import { prisma } from "./prisma";
import { getJakartaWeekBounds } from "./rules";

/**
 * Idempotently ensures the current Asia/Jakarta weekly period exists
 * and all ACTIVE members have a PENDING contribution row for it.
 * Never resets XP, Hood Rank, or historical periods.
 */
export async function ensureCurrentPeriod(referenceDate: Date = new Date()) {
  const bounds = getJakartaWeekBounds(referenceDate);

  const period = await prisma.$transaction(async (tx) => {
    // Close any expired prior periods
    await tx.contributionPeriod.updateMany({
      where: {
        endAt: { lt: bounds.startAt },
        isClosed: false,
      },
      data: { isClosed: true },
    });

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

    return current;
  });

  return period;
}
