import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { logError } from "@/lib/logger";
import { requireMemberAccessForApi } from "@/lib/member-gate-server";
import { AuthError } from "@/lib/auth";

export async function GET() {
  try {
    await requireMemberAccessForApi();
    const currentPeriod = await ensureCurrentPeriod();

    const [
      activeMembersCount,
      contributions,
      topMembers,
      announcements,
    ] = await Promise.all([
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.contribution.findMany({
        where: { periodId: currentPeriod.id },
        select: { status: true, method: true },
      }),
      prisma.member.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ totalXp: "desc" }, { weeklyStreak: "desc" }],
        take: 10,
        select: {
          id: true,
          rpNickname: true,
          profileImage: true,
          totalXp: true,
          weeklyStreak: true,
          currentRank: {
            select: { name: true, order: true, badgeColor: true },
          },
        },
      }),
      prisma.announcement.findMany({
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 5,
        select: {
          id: true,
          title: true,
          content: true,
          category: true,
          publishedAt: true,
        },
      }),
    ]);

    const completedCount = contributions.filter(
      (c) => c.status === "COMPLETE" || c.status === "LATE"
    ).length;
    const pendingCount = contributions.filter(
      (c) => c.status === "PENDING"
    ).length;
    const reviewCount = contributions.filter(
      (c) => c.status === "REVIEW"
    ).length;
    const compliancePct =
      activeMembersCount > 0
        ? Math.round((completedCount / activeMembersCount) * 100)
        : 0;

    const methodBreakdown = {
      DAUN_KANABIS: contributions.filter(
        (c) =>
          c.method === "DAUN_KANABIS" &&
          (c.status === "COMPLETE" || c.status === "LATE")
      ).length,
      MATERIAL: contributions.filter(
        (c) =>
          c.method === "MATERIAL" &&
          (c.status === "COMPLETE" || c.status === "LATE")
      ).length,
      UANG_IC: contributions.filter(
        (c) =>
          c.method === "UANG_IC" &&
          (c.status === "COMPLETE" || c.status === "LATE")
      ).length,
    };

    return NextResponse.json({
      period: {
        id: currentPeriod.id,
        weekKey: currentPeriod.weekKey,
        label: currentPeriod.label,
        startAt: currentPeriod.startAt,
        endAt: currentPeriod.endAt,
      },
      stats: {
        activeMembersCount,
        completedCount,
        pendingCount,
        reviewCount,
        compliancePct,
        methodBreakdown,
      },
      topMembers,
      announcements,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } }
      );
    }
    logError("public_overview_error", error);
    return NextResponse.json(
      { error: "Failed to load public overview" },
      { status: 500 }
    );
  }
}
