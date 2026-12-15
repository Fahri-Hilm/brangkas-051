import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-helpers";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";

export async function GET(req: NextRequest) {
  try {
    await requireMemberAccessForApi();
    const filter = req.nextUrl.searchParams.get("filter") || "all-time";

    if (filter === "weekly" || filter === "monthly") {
      const days = filter === "weekly" ? 7 : 30;
      const since = new Date(Date.now() - days * 86400 * 1000);

      const grouped = await prisma.xpTransaction.groupBy({
        by: ["memberId"],
        where: { createdAt: { gte: since } },
        _sum: { amount: true },
        orderBy: { _sum: { amount: "desc" } },
        take: 50,
      });

      const memberIds = grouped.map((g) => g.memberId);
      const members = await prisma.member.findMany({
        where: { id: { in: memberIds }, status: "ACTIVE" },
        select: {
          id: true,
          rpNickname: true,
          profileImage: true,
          totalXp: true,
          weeklyStreak: true,
          currentRank: { select: { name: true, badgeColor: true, order: true } },
        },
      });

      const memberMap = new Map(members.map((m) => [m.id, m]));
      const leaderboard = grouped
        .map((g) => {
          const m = memberMap.get(g.memberId);
          if (!m) return null;
          return {
            ...m,
            periodXp: g._sum.amount ?? 0,
          };
        })
        .filter(Boolean);

      return NextResponse.json({ filter, leaderboard });
    }

    const members = await prisma.member.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ totalXp: "desc" }, { weeklyStreak: "desc" }],
      take: 50,
      select: {
        id: true,
        rpNickname: true,
        profileImage: true,
        totalXp: true,
        weeklyStreak: true,
        currentRank: { select: { name: true, badgeColor: true, order: true } },
      },
    });

    return NextResponse.json({
      filter: "all-time",
      leaderboard: members.map((m) => ({ ...m, periodXp: m.totalXp })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
