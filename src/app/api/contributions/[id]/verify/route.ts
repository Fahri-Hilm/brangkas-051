import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  CONTRIBUTION_ITEM_SETTING_KEYS,
  contributionFinancialIdempotencyKey,
  contributionInventoryIdempotencyKey,
  contributionInventoryTarget,
} from "@/lib/data-integrity";
import { XP_REWARDS, validateContributionAmount } from "@/lib/rules";
import {
  earnOverpaymentCredit,
  refundAppliedCredit,
} from "@/lib/contribution-credit";
import { grantXpTransaction } from "@/lib/xp-rank-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const verifySchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  markLate: z.boolean().optional(),
  reason: z.string().max(400).optional(),
});

class VerifyConflictError extends Error {}
class VerifyValidationError extends Error {}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth(["OWNER", "BENDAHARA"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = verifySchema.parse(body);

    const existing = await prisma.contribution.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Contribution not found" },
        { status: 404 }
      );
    }

    if (parsed.action === "REJECT") {
      const updated = await prisma.$transaction(async (tx) => {
        const before = await tx.contribution.findUniqueOrThrow({
          where: { id },
          select: {
            memberId: true,
            method: true,
            creditApplied: true,
          },
        });
        const claimed = await tx.contribution.updateMany({
          where: { id, status: { in: ["PENDING", "REVIEW"] } },
          data: {
            status: "PENDING",
            // Reset the recorded deposit; applied credit is refunded
            // below so a rejection never eats the member's credit.
            method: null,
            quantity: 0,
            creditApplied: 0,
            submittedAt: null,
            verifiedById: session.userId,
            verifiedAt: new Date(),
            notes: parsed.reason
              ? `[REJECTED] ${parsed.reason}`
              : "[REJECTED]",
          },
        });
        if (claimed.count === 0) {
          throw new VerifyConflictError("Contribution is already verified.");
        }

        if (before.method && before.creditApplied > 0) {
          await refundAppliedCredit(tx, {
            contributionId: id,
            memberId: before.memberId,
            method: before.method,
            creditApplied: before.creditApplied,
            actorId: session.userId,
            actorName: session.displayName,
            reason: "Setoran ditolak, kredit yang terpakai dikembalikan",
          });
        }

        const contribution = await tx.contribution.findUniqueOrThrow({
          where: { id },
        });

        await recordAuditLog(
          {
            actorId: session.userId,
            actorName: session.displayName,
            action: "CONTRIBUTION_REJECTED",
            entityType: "Contribution",
            entityId: id,
            previousValue: { status: existing.status },
            newValue: { status: "PENDING" },
            reason: parsed.reason,
          },
          tx
        );

        return contribution;
      });

      return NextResponse.json({ contribution: updated });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Claim first. A concurrent approve/reject/record update either wins
      // before this row lock or observes the final status afterwards.
      const claimed = await tx.contribution.updateMany({
        where: { id, status: { in: ["PENDING", "REVIEW"] } },
        data: {
          status: "COMPLETE",
          verifiedById: session.userId,
          verifiedAt: new Date(),
        },
      });
      if (claimed.count === 0) {
        throw new VerifyConflictError("Contribution is already verified.");
      }

      const contribution = await tx.contribution.findUniqueOrThrow({
        where: { id },
        include: { member: true, period: true },
      });

      if (!contribution.method) {
        throw new VerifyValidationError(
          "Contribution has no method recorded."
        );
      }

      const validation = validateContributionAmount(
        contribution.method,
        contribution.quantity
      );
      if (!validation.valid) {
        throw new VerifyValidationError(
          `Cannot approve invalid amount: ${validation.reason}`
        );
      }

      const settings = await tx.systemSetting.findMany({
        where: {
          key: {
            in: [
              "late_grace_period_hours",
              "late_preserves_streak",
              CONTRIBUTION_ITEM_SETTING_KEYS.DAUN_KANABIS,
              CONTRIBUTION_ITEM_SETTING_KEYS.MATERIAL,
            ],
          },
        },
      });
      const settingByKey = Object.fromEntries(
        settings.map((setting) => [setting.key, setting.value])
      );

      const graceHours =
        Number(settingByKey.late_grace_period_hours ?? "0") || 0;
      const deadlineWithGrace = new Date(
        contribution.period.endAt.getTime() + graceHours * 3600 * 1000
      );
      const submittedTime = contribution.submittedAt ?? new Date();
      const isLate =
        parsed.markLate ??
        (contribution.isLate ||
          submittedTime.getTime() > deadlineWithGrace.getTime());
      const finalStatus = isLate ? "LATE" : "COMPLETE";
      const xpAmount = isLate
        ? XP_REWARDS.VALID_LATE
        : XP_REWARDS.VALID_ON_TIME;
      const latePreservesStreak =
        settingByKey.late_preserves_streak === "true";

      const updated =
        finalStatus === "COMPLETE" && contribution.isLate === isLate
          ? contribution
          : await tx.contribution.update({
              where: { id },
              data: { status: finalStatus, isLate },
              include: { member: true, period: true },
            });

      const xp = await grantXpTransaction(
        {
          memberId: contribution.memberId,
          periodId: contribution.periodId,
          amount: xpAmount,
          txType: isLate ? "LATE_REWARD" : "WEEKLY_REWARD",
          reason: `Setoran ${contribution.period.weekKey} (${contribution.method}: ${contribution.quantity})`,
          createdById: session.userId,
          uniqueRewardKey: `${contribution.memberId}:${contribution.periodId}:WEEKLY`,
        },
        tx
      );

      // Streak follows the one XP reward for the period. If that reward was
      // already recorded, this approval must not count the week twice.
      if (xp.granted && (!isLate || latePreservesStreak)) {
        await tx.member.update({
          where: { id: contribution.memberId },
          data: { weeklyStreak: { increment: 1 } },
        });
      }

      // Only the newly deposited portion hits inventory/cash; the
      // credit-applied portion was already credited when it was
      // originally deposited as overpayment.
      const depositedQuantity = Math.max(
        0,
        contribution.quantity -
          contribution.creditApplied -
          contribution.previouslyCreditedQuantity
      );
      let creditedItemName: string | null = null;
      if (contribution.method === "UANG_IC") {
        await tx.financialTransaction.create({
          data: {
            txType: "INCOMING",
            amount: depositedQuantity,
            category: "Weekly Contribution",
            description: `Setoran Uang IC — ${contribution.member.rpNickname} (${contribution.period.weekKey})`,
            verificationStatus: "VERIFIED",
            publicVisible: true,
            relatedContributionId: contribution.id,
            idempotencyKey: contributionFinancialIdempotencyKey(
              contribution.id
            ),
            userId: session.userId,
          },
        });
      } else {
        const target = contributionInventoryTarget(
          contribution.method,
          settingByKey
        );
        if (!target) {
          throw new VerifyValidationError(
            "Contribution inventory target is not configured."
          );
        }

        const invItem = await tx.inventoryItem.findUnique({
          where: { name: target.itemName },
        });
        if (!invItem || invItem.category !== target.category) {
          throw new VerifyValidationError(
            `Inventory item "${target.itemName}" (${target.category}) was not found. Approval cancelled so stock is not credited to the wrong item.`
          );
        }
        creditedItemName = invItem.name;

        await tx.inventoryTransaction.create({
          data: {
            itemId: invItem.id,
            quantity: depositedQuantity,
            txType: "IN",
            description: `Setoran ${contribution.member.rpNickname} (${contribution.period.weekKey})`,
            relatedRef: contribution.id,
            idempotencyKey: contributionInventoryIdempotencyKey(
              contribution.id
            ),
            publicVisible: true,
            userId: session.userId,
          },
        });
        await tx.inventoryItem.update({
          where: { id: invItem.id },
          data: { currentQuantity: { increment: depositedQuantity } },
        });
      }

      await tx.contribution.update({
        where: { id: contribution.id },
        data: {
          previouslyCreditedQuantity:
            contribution.quantity - contribution.creditApplied,
        },
      });

      // No deposit cap: excess over quota becomes carryover credit.
      const credit = await earnOverpaymentCredit(tx, {
        memberId: contribution.memberId,
        method: contribution.method,
        quantity: contribution.quantity,
        contributionId: contribution.id,
        actorId: session.userId,
        actorName: session.displayName,
      });

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "CONTRIBUTION_VERIFIED",
          entityType: "Contribution",
          entityId: id,
          previousValue: { status: existing.status },
          newValue: {
            status: finalStatus,
            xpGranted: xp.granted ? xpAmount : 0,
            xpSkippedDuplicate: Boolean(xp.skipped),
            isLate,
            creditedItemName,
            creditApplied: contribution.creditApplied,
            creditEarned: credit.creditEarned,
            creditBalance: credit.creditBalance,
          },
          reason: parsed.reason,
        },
        tx
      );

      return {
        contribution: { ...updated, creditEarned: credit.creditEarned },
        xpGranted: xp.granted ? xpAmount : 0,
        creditEarned: credit.creditEarned,
        creditBalance: credit.creditBalance,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof VerifyConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof VerifyValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return handleApiError(error);
  }
}
