import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  financialLedgerDelta,
  reconcileInventory,
  reconcileXp,
} from "@/lib/data-integrity";
import { handleApiError } from "@/lib/api-helpers";

/**
 * Ledger reconciliation for Owner/Bendahara. Stored totals are compared with
 * the transaction ledgers; a non-zero difference means the ledger and the
 * cached total disagree and need a correction transaction, not a silent edit.
 */
export async function GET() {
  try {
    await requireAuth(["OWNER", "BENDAHARA"]);

    const [
      items,
      inventoryGroups,
      financialGroups,
      members,
      xpGroups,
      verifiedCashContributions,
      contributionCashLedger,
    ] = await Promise.all([
      prisma.inventoryItem.findMany({
        orderBy: [{ category: "asc" }, { name: "asc" }],
        select: { id: true, name: true, currentQuantity: true },
      }),
      prisma.inventoryTransaction.groupBy({
        by: ["itemId", "txType"],
        _sum: { quantity: true },
      }),
      prisma.financialTransaction.groupBy({
        by: ["txType", "verificationStatus"],
        _sum: { amount: true },
        _count: { _all: true },
      }),
      prisma.member.findMany({
        orderBy: { rpNickname: "asc" },
        select: { id: true, rpNickname: true, totalXp: true },
      }),
      prisma.xpTransaction.groupBy({
        by: ["memberId"],
        _sum: { amount: true },
      }),
      prisma.contribution.aggregate({
        where: {
          method: "UANG_IC",
          status: { in: ["COMPLETE", "LATE"] },
        },
        _sum: { quantity: true },
        _count: { _all: true },
      }),
      prisma.financialTransaction.aggregate({
        where: {
          txType: "INCOMING",
          verificationStatus: "VERIFIED",
          relatedContributionId: { not: null },
        },
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const inventory = reconcileInventory(
      items,
      inventoryGroups.map((group) => ({
        itemId: group.itemId,
        txType: group.txType,
        quantity: group._sum.quantity ?? 0,
      }))
    );

    const financial = financialGroups.reduce(
      (summary, group) => {
        if (group.verificationStatus === "VERIFIED") {
          summary.verifiedBalance += financialLedgerDelta({
            txType: group.txType,
            amount: group._sum.amount ?? 0,
          });
          summary.verifiedCount += group._count._all;
        } else {
          summary.pendingCount += group._count._all;
        }
        return summary;
      },
      { verifiedBalance: 0, verifiedCount: 0, pendingCount: 0 }
    );

    const xp = reconcileXp(
      members,
      xpGroups.map((group) => ({
        memberId: group.memberId,
        amount: group._sum.amount ?? 0,
      }))
    );

    const contributionCash = {
      verifiedContributionTotal: verifiedCashContributions._sum.quantity ?? 0,
      verifiedContributionCount: verifiedCashContributions._count._all,
      ledgerTotal: contributionCashLedger._sum.amount ?? 0,
      ledgerCount: contributionCashLedger._count._all,
      difference:
        (verifiedCashContributions._sum.quantity ?? 0) -
        (contributionCashLedger._sum.amount ?? 0),
    };

    const inventoryDifferences = inventory.filter(
      (row) => row.difference !== 0
    );
    const xpDifferences = xp.filter((row) => row.difference !== 0);

    return NextResponse.json({
      ok:
        inventoryDifferences.length === 0 &&
        xpDifferences.length === 0 &&
        contributionCash.difference === 0,
      generatedAt: new Date().toISOString(),
      inventory,
      inventoryDifferences,
      financial,
      contributionCash,
      xp,
      xpDifferences,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
