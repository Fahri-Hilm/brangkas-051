import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { syncMemberHoodRank } from "@/lib/xp-rank-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";

const updateRanksSchema = z.object({
  ranks: z.array(
    z.object({
      id: z.string().uuid(),
      minXp: z.number().int().min(0).nullable(),
      badgeColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    })
  ),
});

export async function GET() {
  try {
    const ranks = await prisma.hoodRank.findMany({
      orderBy: { order: "asc" },
      include: {
        _count: { select: { members: true } },
      },
    });
    return NextResponse.json({ ranks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth(["OWNER"]);
    const body = await req.json();
    const parsed = updateRanksSchema.parse(body);

    const previousRanks = await prisma.hoodRank.findMany({
      orderBy: { order: "asc" },
    });

    await prisma.$transaction(async (tx) => {
      for (const r of parsed.ranks) {
        await tx.hoodRank.update({
          where: { id: r.id },
          data: {
            minXp: r.minXp,
            ...(r.badgeColor ? { badgeColor: r.badgeColor } : {}),
          },
        });
      }

      const members = await tx.member.findMany({ select: { id: true } });
      for (const m of members) {
        await syncMemberHoodRank(m.id, "Rank threshold updated by Owner", tx);
      }

      await recordAuditLog(
        {
          actorId: session.userId,
          actorName: session.displayName,
          action: "RANK_THRESHOLDS_UPDATED",
          entityType: "HoodRank",
          entityId: "GLOBAL",
          previousValue: previousRanks.map((p) => ({
            name: p.name,
            minXp: p.minXp,
          })),
          newValue: parsed.ranks,
        },
        tx
      );
    });

    const updated = await prisma.hoodRank.findMany({
      orderBy: { order: "asc" },
    });
    return NextResponse.json({ ranks: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
