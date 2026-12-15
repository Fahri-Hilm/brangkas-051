import type {
  ContributionMethod,
  Prisma,
} from "@/generated/prisma/client";
import { recordAuditLog } from "./audit";
import { XP_REWARDS } from "./rules";
import { grantXpTransaction } from "./xp-rank-service";

type Tx = Prisma.TransactionClient;

/**
 * Overpayment carryover credit.
 *
 * Weekly quota = rule.min (MATERIAL 500, DAUN_KANABIS 100, UANG_IC 25000).
 * There is NO deposit cap: any amount >= quota can be approved.
 * Carryover credit applies per item method (Material, Daun Kanabis):
 * excess over quota becomes credit for that member + method.
 * UANG_IC is excluded: cash goes into the treasury as-is and never
 * becomes credit / auto-lunas. At the start
 * of a new period the credit auto-applies (full quota -> auto lunas,
 * partial -> member tops up the rest). Remaining credit persists across
 * as many weeks as it covers. Credit is a ledger
 * (contribution_credit_transactions) plus a balance row (member_credits);
 * every movement carries a unique idempotency key so period open/close,
 * verify, refund, and reversal can never double-spend it.
 */

export {
  isCreditMethod,
  planCreditApplication,
  quotaFor,
  simulateCreditWeeks,
  splitOverpayment,
} from "./contribution-credit-shared";
export type {
  CreditApplicationPlan,
  CreditBalance,
} from "./contribution-credit-shared";
import type { CreditBalance } from "./contribution-credit-shared";
import {
  planCreditApplication,
  quotaFor,
  splitOverpayment,
} from "./contribution-credit-shared";

async function adjustBalance(
  tx: Tx,
  memberId: string,
  method: ContributionMethod,
  delta: number
): Promise<number> {
  const row = await tx.memberCredit.upsert({
    where: { memberId_method: { memberId, method } },
    create: { memberId, method, balance: delta },
    update: { balance: { increment: delta } },
    select: { balance: true },
  });
  return row.balance;
}

/**
 * Earns credit for the excess part of a verified contribution.
 * Idempotent per contribution: re-verify/replay returns the original earn.
 */
export async function earnOverpaymentCredit(
  tx: Tx,
  params: {
    memberId: string;
    method: ContributionMethod;
    quantity: number;
    contributionId: string;
    actorId: string;
    actorName: string;
  }
): Promise<{ creditEarned: number; creditBalance: number | null }> {
  const { excess } = splitOverpayment(params.method, params.quantity);
  if (excess <= 0) return { creditEarned: 0, creditBalance: null };

  const idempotencyKey = `credit-earn:${params.contributionId}`;
  const existing = await tx.contributionCreditTransaction.findUnique({
    where: { idempotencyKey },
    select: { delta: true, balanceAfter: true },
  });
  if (existing) {
    return { creditEarned: existing.delta, creditBalance: existing.balanceAfter };
  }

  const balanceAfter = await adjustBalance(
    tx,
    params.memberId,
    params.method,
    excess
  );
  await tx.contributionCreditTransaction.create({
    data: {
      memberId: params.memberId,
      method: params.method,
      txType: "EARNED_OVERPAYMENT",
      delta: excess,
      balanceAfter,
      sourceContributionId: params.contributionId,
      idempotencyKey,
      reason: `Kelebihan setoran ${params.method} ${params.quantity} di atas kuota ${quotaFor(params.method)} jadi kredit minggu depan`,
    },
  });
  await tx.contribution.update({
    where: { id: params.contributionId },
    data: { creditEarned: excess },
  });
  await recordAuditLog(
    {
      actorId: params.actorId,
      actorName: params.actorName,
      action: "CREDIT_EARNED_OVERPAYMENT",
      entityType: "Contribution",
      entityId: params.contributionId,
      newValue: {
        memberId: params.memberId,
        method: params.method,
        quantity: params.quantity,
        quota: quotaFor(params.method),
        creditEarned: excess,
        creditBalance: balanceAfter,
      },
    },
    tx
  );
  return { creditEarned: excess, creditBalance: balanceAfter };
}

/**
 * Auto-applies credit to every still-empty PENDING contribution row of a
 * period. Full cover -> COMPLETE (auto lunas, XP + streak like an on-time
 * deposit, no inventory/financial re-credit because the goods/cash were
 * already credited when originally deposited). Partial -> row carries
 * method + quantity = applied credit and waits for a top-up deposit.
 * Safe to call on every ensureCurrentPeriod: claimed rows and the
 * per-member-per-period ledger key make replays no-ops.
 */
export async function applyCreditsToPeriod(
  tx: Tx,
  period: { id: string; weekKey: string }
): Promise<{ appliedCount: number; autoCompleteCount: number }> {
  const pendingRows = await tx.contribution.findMany({
    where: {
      periodId: period.id,
      status: "PENDING",
      quantity: 0,
      creditApplied: 0,
      member: { status: "ACTIVE" },
    },
    select: { id: true, memberId: true },
  });
  if (pendingRows.length === 0) return { appliedCount: 0, autoCompleteCount: 0 };

  const credits = await tx.memberCredit.findMany({
    where: {
      memberId: { in: pendingRows.map((row) => row.memberId) },
      balance: { gt: 0 },
    },
    select: { memberId: true, method: true, balance: true },
  });
  if (credits.length === 0) return { appliedCount: 0, autoCompleteCount: 0 };

  const creditsByMember = new Map<string, CreditBalance[]>();
  for (const credit of credits) {
    const list = creditsByMember.get(credit.memberId) ?? [];
    list.push({ method: credit.method, balance: credit.balance });
    creditsByMember.set(credit.memberId, list);
  }

  let appliedCount = 0;
  let autoCompleteCount = 0;

  for (const row of pendingRows) {
    const plan = planCreditApplication(creditsByMember.get(row.memberId) ?? []);
    if (!plan) continue;

    const idempotencyKey = `credit-apply:${row.memberId}:${period.id}`;
    const already = await tx.contributionCreditTransaction.findUnique({
      where: { idempotencyKey },
      select: { id: true },
    });
    if (already) continue;

    // Claim the contribution row first; a concurrent deposit/verify wins
    // and this application becomes a no-op instead of overwriting it.
    const claimed = await tx.contribution.updateMany({
      where: {
        id: row.id,
        status: "PENDING",
        quantity: 0,
        creditApplied: 0,
      },
      data: {
        method: plan.method,
        quantity: plan.applied,
        creditApplied: plan.applied,
        status: plan.complete ? "COMPLETE" : "PENDING",
        isLate: false,
        submittedAt: plan.complete ? new Date() : null,
        verifiedAt: plan.complete ? new Date() : null,
        notes: plan.complete
          ? `[AUTO LUNAS KREDIT] Kuota ${plan.quota} ${plan.method} tertutup kredit kelebihan setoran sebelumnya. Sisa kredit ${plan.remaining}.`
          : `[KREDIT SEBAGIAN] Kredit ${plan.applied} ${plan.method} terpakai, kurang ${plan.shortfall} lagi buat lunas minggu ini.`,
      },
    });
    if (claimed.count === 0) continue;

    // Conditional decrement: balance can never be double-spent or go
    // negative through application, even under concurrent period opens.
    const debited = await tx.memberCredit.updateMany({
      where: {
        memberId: row.memberId,
        method: plan.method,
        balance: { gte: plan.applied },
      },
      data: { balance: { decrement: plan.applied } },
    });
    if (debited.count === 0) {
      throw new Error("Credit balance changed during auto-apply.");
    }

    await tx.contributionCreditTransaction.create({
      data: {
        memberId: row.memberId,
        method: plan.method,
        txType: "APPLIED_TO_PERIOD",
        delta: -plan.applied,
        balanceAfter: plan.remaining,
        sourceContributionId: row.id,
        appliedPeriodId: period.id,
        idempotencyKey,
        reason: plan.complete
          ? `Auto lunas ${period.weekKey}: kredit ${plan.applied} ${plan.method} menutup kuota ${plan.quota}`
          : `Kredit sebagian ${period.weekKey}: ${plan.applied} ${plan.method} terpakai, kurang ${plan.shortfall}`,
      },
    });

    if (plan.complete) {
      const xp = await grantXpTransaction(
        {
          memberId: row.memberId,
          periodId: period.id,
          amount: XP_REWARDS.VALID_ON_TIME,
          txType: "WEEKLY_REWARD",
          reason: `Auto lunas kredit ${period.weekKey} (${plan.method}: ${plan.applied})`,
          createdById: null,
          uniqueRewardKey: `${row.memberId}:${period.id}:WEEKLY`,
        },
        tx
      );
      if (xp.granted) {
        await tx.member.update({
          where: { id: row.memberId },
          data: { weeklyStreak: { increment: 1 } },
        });
      }
      autoCompleteCount += 1;
    }

    await recordAuditLog(
      {
        actorName: "System",
        action: plan.complete
          ? "CREDIT_AUTO_LUNAS"
          : "CREDIT_APPLIED_PARTIAL",
        entityType: "Contribution",
        entityId: row.id,
        newValue: {
          memberId: row.memberId,
          weekKey: period.weekKey,
          method: plan.method,
          applied: plan.applied,
          quota: plan.quota,
          shortfall: plan.shortfall,
          creditRemaining: plan.remaining,
        },
      },
      tx
    );
    appliedCount += 1;
  }

  return { appliedCount, autoCompleteCount };
}

/**
 * Returns credit that was applied to a contribution row (reject, or the
 * treasurer records a different method instead). Idempotent per row.
 */
export async function refundAppliedCredit(
  tx: Tx,
  params: {
    contributionId: string;
    memberId: string;
    method: ContributionMethod;
    creditApplied: number;
    actorId?: string | null;
    actorName: string;
    reason: string;
  }
): Promise<{ refunded: number }> {
  if (params.creditApplied <= 0) return { refunded: 0 };

  const idempotencyKey = `credit-refund:${params.contributionId}`;
  const existing = await tx.contributionCreditTransaction.findUnique({
    where: { idempotencyKey },
    select: { id: true },
  });
  if (existing) return { refunded: 0 };

  const balanceAfter = await adjustBalance(
    tx,
    params.memberId,
    params.method,
    params.creditApplied
  );
  await tx.contributionCreditTransaction.create({
    data: {
      memberId: params.memberId,
      method: params.method,
      txType: "REFUNDED",
      delta: params.creditApplied,
      balanceAfter,
      sourceContributionId: params.contributionId,
      idempotencyKey,
      reason: params.reason,
    },
  });
  await recordAuditLog(
    {
      actorId: params.actorId ?? null,
      actorName: params.actorName,
      action: "CREDIT_REFUNDED",
      entityType: "Contribution",
      entityId: params.contributionId,
      newValue: {
        memberId: params.memberId,
        method: params.method,
        refunded: params.creditApplied,
        creditBalance: balanceAfter,
      },
      reason: params.reason,
    },
    tx
  );
  return { refunded: params.creditApplied };
}

/**
 * Claws back earned credit when the underlying deposit is reversed.
 * Balance may go negative if the credit was already spent; a negative
 * balance simply blocks future auto-apply until new excess covers it.
 */
export async function clawbackCredit(
  tx: Tx,
  params: {
    memberId: string;
    method: ContributionMethod;
    amount: number;
    contributionId: string;
    idempotencyKey: string;
    actorId?: string | null;
    actorName: string;
    reason: string;
  }
): Promise<{ clawedBack: number; creditBalance: number | null }> {
  if (params.amount <= 0) return { clawedBack: 0, creditBalance: null };

  const existing = await tx.contributionCreditTransaction.findUnique({
    where: { idempotencyKey: params.idempotencyKey },
    select: { delta: true, balanceAfter: true },
  });
  if (existing) {
    return { clawedBack: -existing.delta, creditBalance: existing.balanceAfter };
  }

  const balanceAfter = await adjustBalance(
    tx,
    params.memberId,
    params.method,
    -params.amount
  );
  await tx.contributionCreditTransaction.create({
    data: {
      memberId: params.memberId,
      method: params.method,
      txType: "REVERSAL_CLAWBACK",
      delta: -params.amount,
      balanceAfter,
      sourceContributionId: params.contributionId,
      idempotencyKey: params.idempotencyKey,
      reason: params.reason,
    },
  });
  await recordAuditLog(
    {
      actorId: params.actorId ?? null,
      actorName: params.actorName,
      action: "CREDIT_REVERSAL_CLAWBACK",
      entityType: "Contribution",
      entityId: params.contributionId,
      newValue: {
        memberId: params.memberId,
        method: params.method,
        clawedBack: params.amount,
        creditBalance: balanceAfter,
      },
      reason: params.reason,
    },
    tx
  );
  return { clawedBack: params.amount, creditBalance: balanceAfter };
}
