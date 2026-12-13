import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { grantXpTransaction } from "@/lib/xp-rank-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const xpAdjustSchema = z.object({
  memberId: z.string().uuid(),
  amount: z.number().int().refine((n) => n !== 0, "XP amount cannot be zero"),
  reason: z.string().trim().min(3).max(300),
});

export async function GET() {
  try {
    await requireAuth(["OWNER", "BENDAHARA"]);
    const history = await prisma.xpTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        member: { select: { id: true, rpNickname: true } },
        period: { select: { weekKey: true } },
        createdBy: { select: { displayName: true } },
      },
    });
    return NextResponse.json({ history });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = xpAdjustSchema.parse(body);

    const member = await prisma.member.findUnique({
      where: { id: parsed.memberId },
    });
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await grantXpTransaction(
        {
          memberId: parsed.memberId,
          amount: parsed.amount,
          txType: "OWNER_ADJUSTMENT",
          reason: parsed.reason,
          createdById: session.userId,
        },
        tx
      );

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "XP_ADJUSTMENT",
          entityType: "Member",
          entityId: parsed.memberId,
          previousValue: { totalXp: member.totalXp },
          newValue: { totalXp: member.totalXp + parsed.amount, delta: parsed.amount },
          reason: parsed.reason,
        },
        tx
      );
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
