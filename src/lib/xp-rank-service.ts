import type { Prisma, XpTxType } from "@/generated/prisma/client";
import { selectAutoRank } from "./data-integrity";
import { prisma } from "./prisma";

type DbClient = Prisma.TransactionClient | typeof prisma;

/**
 * Evaluates a member's totalXp against HoodRank thresholds and updates their
 * rank + RankHistory if it changed. Automatic rank only runs when every rank
 * has a valid threshold; partial configuration leaves promotion manual and
 * can never demote a member to the only configured rank.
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

  const ranks = await db.hoodRank.findMany({
    orderBy: { order: "asc" },
  });

  const matched = selectAutoRank(member.totalXp, ranks);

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
    createdById: string | null;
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
