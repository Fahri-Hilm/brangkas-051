import React from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getJakartaWeekBounds } from "@/lib/rules";
import {
  LOW_STOCK_SETTING_KEY,
  findLowStockItems,
} from "@/lib/treasurer-ops";
import {
  EMPTY_DASHBOARD_BADGES,
  computeDashboardBadges,
  type DashboardBadges,
} from "@/lib/dashboard-badges";
import { DashboardShell } from "@/components/DashboardShell";

export const dynamic = "force-dynamic";

/**
 * Sidebar badge counts, computed server-side on every dashboard render
 * (read-only: the current period is looked up, never created here).
 * A badge failure must not take the whole dashboard down, so any error
 * degrades to no badges.
 */
async function loadDashboardBadges(): Promise<DashboardBadges> {
  try {
    const { weekKey } = getJakartaWeekBounds();
    const [reviewCount, activeMembers, currentPeriod, items, lowStockSetting, pendingScanCount] =
      await Promise.all([
        prisma.contribution.count({ where: { status: "REVIEW" } }),
        prisma.member.findMany({
          where: { status: "ACTIVE" },
          select: { id: true },
        }),
        prisma.contributionPeriod.findUnique({
          where: { weekKey },
          select: {
            contributions: { select: { memberId: true, status: true } },
          },
        }),
        prisma.inventoryItem.findMany({
          select: {
            name: true,
            category: true,
            currentQuantity: true,
            unit: true,
          },
        }),
        prisma.systemSetting.findUnique({
          where: { key: LOW_STOCK_SETTING_KEY },
          select: { value: true },
        }),
        prisma.vaultScan
          .count({ where: { status: "PENDING" } })
          .catch(() => 0),
      ]);

    return computeDashboardBadges({
      reviewCount,
      activeMemberIds: activeMembers.map((m: { id: string }) => m.id),
      currentContributions: currentPeriod?.contributions ?? [],
      lowStockCount: findLowStockItems(items, lowStockSetting?.value).length,
      pendingScanCount,
    });
  } catch (err) {
    console.error("Gagal memuat badge sidebar dashboard:", err);
    return EMPTY_DASHBOARD_BADGES;
  }
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const badges = await loadDashboardBadges();

  return (
    <DashboardShell user={session} badges={badges}>
      {children}
    </DashboardShell>
  );
}
