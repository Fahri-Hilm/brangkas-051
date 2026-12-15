import { recordAuditLog } from "./audit";
import { applyCreditsToPeriod } from "./contribution-credit";
import { shouldResetStreak } from "./data-integrity";
import { prisma } from "./prisma";
import { getJakartaWeekBounds } from "./rules";

/**
 * Idempotently ensures the current Asia/Jakarta weekly period exists
 * and all ACTIVE members have a PENDING contribution row for it.
 * Closing an expired period resets streaks that did not qualify in it.
 * Never resets XP or Hood Rank.
 */
export async function ensureCurrentPeriod(referenceDate: Date = new Date()) {
  const bounds = getJakartaWeekBounds(referenceDate);

  const period = await prisma.$transaction(async (tx) => {
    const expiredPeriods = await tx.contributionPeriod.findMany({
      where: {
        endAt: { lt: bounds.startAt },
        isClosed: false,
      },
      orderBy: { endAt: "asc" },
      select: { id: true, weekKey: true },
    });

    if (expiredPeriods.length > 0) {
      const lateStreakSetting = await tx.systemSetting.findUnique({
        where: { key: "late_preserves_streak" },
      });
      const latePreservesStreak = lateStreakSetting?.value === "true";

      for (const expired of expiredPeriods) {
        // Only the transaction that wins this conditional update may reset
        // streaks for the period, so concurrent ensure calls cannot repeat it.
        const claimed = await tx.contributionPeriod.updateMany({
          where: { id: expired.id, isClosed: false },
          data: { isClosed: true },
        });
        if (claimed.count === 0) continue;

        const contributions = await tx.contribution.findMany({
          where: { periodId: expired.id },
          select: { memberId: true, status: true },
        });
        // Only members with an obligation row in this period are evaluated.
        // Someone who joined after it ended must not lose a later streak.
        const resetMemberIds = contributions
          .filter((contribution) =>
            shouldResetStreak(contribution.status, latePreservesStreak)
          )
          .map((contribution) => contribution.memberId);

        if (resetMemberIds.length > 0) {
          await tx.member.updateMany({
            where: {
              id: { in: resetMemberIds },
              weeklyStreak: { not: 0 },
            },
            data: { weeklyStreak: 0 },
          });
        }

        await recordAuditLog(
          {
            actorName: "System",
            action: "PERIOD_CLOSED_STREAKS_EVALUATED",
            entityType: "ContributionPeriod",
            entityId: expired.id,
            newValue: {
              weekKey: expired.weekKey,
              latePreservesStreak,
              resetMemberIds,
            },
          },
          tx
        );
      }
    }

    const current = await tx.contributionPeriod.upsert({
      where: { weekKey: bounds.weekKey },
      update: {},
      create: {
        weekKey: bounds.weekKey,
        label: bounds.label,
        startAt: bounds.startAt,
        endAt: bounds.endAt,
        isClosed: false,
      },
    });

    const activeMembers = await tx.member.findMany({
      where: { status: "ACTIVE" },
      select: { id: true },
    });

    if (activeMembers.length > 0) {
      await tx.contribution.createMany({
        data: activeMembers.map((m) => ({
          memberId: m.id,
          periodId: current.id,
          status: "PENDING",
          quantity: 0,
        })),
        skipDuplicates: true,
      });
    }

    // Overpayment credit auto-applies to the fresh period: full cover is
    // auto lunas, partial waits for top-up. Idempotent on replays.
    await applyCreditsToPeriod(tx, current);

    return current;
  });

  return period;
}
