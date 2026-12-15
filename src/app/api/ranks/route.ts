import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { validateRankThresholds } from "@/lib/data-integrity";
import { syncMemberHoodRank } from "@/lib/xp-rank-service";
import { recordAuditLog } from "@/lib/audit";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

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
    await requireMemberAccessForApi();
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

    const updatesById = new Map(parsed.ranks.map((rank) => [rank.id, rank]));
    if (updatesById.size !== parsed.ranks.length) {
      return NextResponse.json(
        { error: "Each rank may only be updated once per request." },
        { status: 400 }
      );
    }
    if (parsed.ranks.some((rank) => !previousRanks.some((p) => p.id === rank.id))) {
      return NextResponse.json({ error: "Rank not found" }, { status: 404 });
    }

    const mergedRanks = previousRanks.map((rank) => ({
      ...rank,
      minXp: updatesById.has(rank.id)
        ? updatesById.get(rank.id)!.minXp
        : rank.minXp,
    }));
    const thresholdError = validateRankThresholds(mergedRanks);
    const thresholdsChanged = mergedRanks.some(
      (rank, index) => rank.minXp !== previousRanks[index].minXp
    );
    if (thresholdError && thresholdsChanged) {
      return NextResponse.json({ error: thresholdError }, { status: 400 });
    }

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
