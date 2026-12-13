import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { XP_REWARDS, validateContributionAmount } from "@/lib/rules";
import { grantXpTransaction } from "@/lib/xp-rank-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const verifySchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  markLate: z.boolean().optional(),
  reason: z.string().max(400).optional(),
});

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
      include: { member: true, period: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Contribution not found" },
        { status: 404 }
      );
    }

    if (existing.status === "COMPLETE" || existing.status === "LATE") {
      return NextResponse.json(
        { error: "Contribution is already verified." },
        { status: 409 }
      );
    }

    if (parsed.action === "REJECT") {
      const updated = await prisma.$transaction(async (tx) => {
        const c = await tx.contribution.update({
          where: { id },
          data: {
            status: "PENDING",
            verifiedById: session.userId,
            verifiedAt: new Date(),
            notes: parsed.reason
              ? `[REJECTED] ${parsed.reason}`
              : "[REJECTED]",
          },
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

        return c;
      });

      return NextResponse.json({ contribution: updated });
    }

    // APPROVE flow
    if (!existing.method) {
      return NextResponse.json(
        { error: "Contribution has no method recorded." },
        { status: 400 }
      );
    }

    const validation = validateContributionAmount(
      existing.method,
      existing.quantity
    );
    if (!validation.valid) {
      return NextResponse.json(
        {
          error: `Cannot approve invalid amount: ${validation.reason}`,
        },
        { status: 400 }
      );
    }

    const graceSetting = await prisma.systemSetting.findUnique({
      where: { key: "late_grace_period_hours" },
    });
    const lateStreakSetting = await prisma.systemSetting.findUnique({
      where: { key: "late_preserves_streak" },
    });

    const graceHours = Number(graceSetting?.value ?? "0") || 0;
    const deadlineWithGrace = new Date(
      existing.period.endAt.getTime() + graceHours * 3600 * 1000
    );
    const submittedTime = existing.submittedAt ?? new Date();
    const isLate =
      parsed.markLate ??
      (existing.isLate || submittedTime.getTime() > deadlineWithGrace.getTime());

    const finalStatus = isLate ? "LATE" : "COMPLETE";
    const xpAmount = isLate ? XP_REWARDS.VALID_LATE : XP_REWARDS.VALID_ON_TIME;
    const latePreservesStreak = lateStreakSetting?.value === "true";

    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.contribution.update({
        where: { id },
        data: {
          status: finalStatus,
          isLate,
          verifiedById: session.userId,
          verifiedAt: new Date(),
        },
      });

      // Atomic XP reward (prevents duplicate rewards via uniqueRewardKey)
      await grantXpTransaction(
        {
          memberId: existing.memberId,
          periodId: existing.periodId,
          amount: xpAmount,
          txType: isLate ? "LATE_REWARD" : "WEEKLY_REWARD",
          reason: `Setoran ${existing.period.weekKey} (${existing.method}: ${existing.quantity})`,
          createdById: session.userId,
          uniqueRewardKey: `${existing.memberId}:${existing.periodId}:WEEKLY`,
        },
        tx
      );

      // Update weekly streak
      if (!isLate || latePreservesStreak) {
        await tx.member.update({
          where: { id: existing.memberId },
          data: { weeklyStreak: { increment: 1 } },
        });
      }

      // Sync Inventory or Financial Record atomically
      if (existing.method === "UANG_IC") {
        await tx.financialTransaction.create({
          data: {
            txType: "INCOMING",
            amount: existing.quantity,
            category: "Weekly Contribution",
            description: `Setoran Uang IC — ${existing.member.rpNickname} (${existing.period.weekKey})`,
            verificationStatus: "VERIFIED",
            publicVisible: true,
            relatedContributionId: existing.id,
            userId: session.userId,
          },
        });
      } else {
        const invCategory =
          existing.method === "DAUN_KANABIS" ? "DAUN_KANABIS" : "MATERIAL";
        const invItem = await tx.inventoryItem.findFirst({
          where: { category: invCategory },
        });
        if (invItem) {
          await tx.inventoryTransaction.create({
            data: {
              itemId: invItem.id,
              quantity: existing.quantity,
              txType: "IN",
              description: `Setoran ${existing.member.rpNickname} (${existing.period.weekKey})`,
              relatedRef: existing.id,
              idempotencyKey: `contrib:${existing.id}`,
              publicVisible: true,
              userId: session.userId,
            },
          });
          await tx.inventoryItem.update({
            where: { id: invItem.id },
            data: { currentQuantity: { increment: existing.quantity } },
          });
        }
      }

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "CONTRIBUTION_VERIFIED",
          entityType: "Contribution",
          entityId: id,
          previousValue: { status: existing.status },
          newValue: { status: finalStatus, xpGranted: xpAmount, isLate },
          reason: parsed.reason,
        },
        tx
      );

      return updated;
    });

    return NextResponse.json({ contribution: result, xpGranted: xpAmount });
  } catch (error) {
    return handleApiError(error);
  }
}
