import type { Prisma, XpTxType } from "@/generated/prisma/client";
import { prisma } from "./prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Evaluates a member's totalXp against configured HoodRank thresholds (minXp != null)
 * and updates their rank + RankHistory if it changed.
 */
export async function syncMemberHoodRank(
  memberId: string,
  reason: string,
  db: DbClient = prisma
): Promise<void> {
  const member = await db.member.findUnique({
    where: { id: memberId },
    select: { id: true, totalXp: true, currentRankId: true },
  });
  if (!member) return;

  const configuredRanks = await db.hoodRank.findMany({
    where: { minXp: { not: null } },
    orderBy: [{ minXp: "desc" }, { order: "desc" }],
  });

  if (configuredRanks.length === 0) return;

  const matched =
    configuredRanks.find((r) => (r.minXp ?? 0) <= member.totalXp) ?? null;

  if (!matched || matched.id === member.currentRankId) return;

  await db.member.update({
    where: { id: member.id },
    data: { currentRankId: matched.id },
  });

  await db.rankHistory.create({
    data: {
      memberId: member.id,
      previousRankId: member.currentRankId,
      newRankId: matched.id,
      reason,
    },
  });
}

/**
 * Grants XP to a member atomically. For weekly contribution rewards,
 * uses uniqueRewardKey so duplicate rewards for the same period are impossible.
 */
export async function grantXpTransaction(
  params: {
    memberId: string;
    periodId?: string | null;
    amount: number;
    txType: XpTxType;
    reason: string;
    createdById: string;
    uniqueRewardKey?: string | null;
  },
  db: DbClient = prisma
): Promise<{ granted: boolean; skipped?: boolean }> {
  if (params.uniqueRewardKey) {
    const existing = await db.xpTransaction.findUnique({
      where: { uniqueRewardKey: params.uniqueRewardKey },
      select: { id: true },
    });
    if (existing) {
      return { granted: false, skipped: true };
    }
  }

  await db.xpTransaction.create({
    data: {
      memberId: params.memberId,
      periodId: params.periodId ?? null,
      amount: params.amount,
      txType: params.txType,
      reason: params.reason,
      uniqueRewardKey: params.uniqueRewardKey ?? null,
      createdById: params.createdById,
    },
  });

  await db.member.update({
    where: { id: params.memberId },
    data: {
      totalXp: { increment: params.amount },
    },
  });

  await syncMemberHoodRank(
    params.memberId,
    `XP ${params.amount >= 0 ? "+" : ""}${params.amount}: ${params.reason}`,
    db
  );

  return { granted: true };
}
