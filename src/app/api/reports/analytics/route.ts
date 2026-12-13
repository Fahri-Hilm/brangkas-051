import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    await requireAuth(["OWNER", "BENDAHARA"]);

    const [periodsDesc, activeMembers, items, txs] = await Promise.all([
      prisma.contributionPeriod.findMany({
        orderBy: { startAt: "desc" },
        take: 8,
        include: {
          contributions: {
            select: {
              status: true,
              method: true,
              quantity: true,
            },
          },
        },
      }),
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.inventoryItem.findMany({
        orderBy: [{ currentQuantity: "desc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          category: true,
          currentQuantity: true,
          unit: true,
        },
      }),
      prisma.inventoryTransaction.findMany({
        orderBy: { createdAt: "desc" },
        take: 500,
        select: {
          itemId: true,
          txType: true,
          quantity: true,
          createdAt: true,
        },
      }),
    ]);

    const periods = [...periodsDesc].reverse();

    const methodTotals = {
      DAUN_KANABIS: 0,
      MATERIAL: 0,
      UANG_IC: 0,
    };

    const weeklyTrends = periods.map((p) => {
      let complete = 0;
      let late = 0;
      let pending = 0;
      let inactive = 0;

      const methods = {
        DAUN_KANABIS: 0,
        MATERIAL: 0,
        UANG_IC: 0,
      };
      const quantities = {
        DAUN_KANABIS: 0,
        MATERIAL: 0,
        UANG_IC: 0,
      };

      for (const c of p.contributions) {
        if (c.status === "COMPLETE") complete += 1;
        else if (c.status === "LATE") late += 1;
        else if (c.status === "PENDING" || c.status === "REVIEW") pending += 1;
        else if (c.status === "INACTIVE") inactive += 1;

        if (c.method && (c.status === "COMPLETE" || c.status === "LATE" || c.status === "REVIEW")) {
          methods[c.method] += 1;
          quantities[c.method] += c.quantity;
          if (c.status === "COMPLETE" || c.status === "LATE") {
            methodTotals[c.method] += 1;
          }
        }
      }

      const eligibleTotal = p.contributions.length - inactive;
      const fulfilled = complete + late;
      const complianceRate =
        eligibleTotal > 0 ? Math.round((fulfilled / eligibleTotal) * 100) : 0;

      return {
        id: p.id,
        weekKey: p.weekKey,
        label: p.label,
        startAt: p.startAt.toISOString(),
        endAt: p.endAt.toISOString(),
        isClosed: p.isClosed,
        total: eligibleTotal,
        complete,
        late,
        pending,
        complianceRate,
        methods,
        quantities,
      };
    });

    const periodMovements = periods.map((p) => {
      let inCount = 0;
      let outCount = 0;
      let adjustmentCount = 0;
      let inQty = 0;
      let outQty = 0;

      for (const tx of txs) {
        if (tx.createdAt >= p.startAt && tx.createdAt <= p.endAt) {
          if (tx.txType === "IN") {
            inCount += 1;
            inQty += tx.quantity;
          } else if (tx.txType === "OUT") {
            outCount += 1;
            outQty += tx.quantity;
          } else {
            adjustmentCount += 1;
          }
        }
      }

      return {
        weekKey: p.weekKey,
        label: p.label,
        inCount,
        outCount,
        adjustmentCount,
        inQty,
        outQty,
      };
    });

    const itemMovementMap = new Map<string, { inTotal: number; outTotal: number }>();
    let totalInTx = 0;
    let totalOutTx = 0;
    let totalAdjTx = 0;

    for (const tx of txs) {
      if (tx.txType === "IN") totalInTx += 1;
      else if (tx.txType === "OUT") totalOutTx += 1;
      else totalAdjTx += 1;

      const cur = itemMovementMap.get(tx.itemId) ?? { inTotal: 0, outTotal: 0 };
      if (tx.txType === "IN") cur.inTotal += tx.quantity;
      else if (tx.txType === "OUT") cur.outTotal += tx.quantity;
      itemMovementMap.set(tx.itemId, cur);
    }

    const topItems = items.slice(0, 8).map((item) => {
      const mov = itemMovementMap.get(item.id) ?? { inTotal: 0, outTotal: 0 };
      return {
        id: item.id,
        name: item.name,
        category: item.category,
        currentQuantity: item.currentQuantity,
        unit: item.unit,
        inTotal: mov.inTotal,
        outTotal: mov.outTotal,
      };
    });

    const periodsWithData = weeklyTrends.filter((w) => w.total > 0);
    const avgComplianceRate =
      periodsWithData.length > 0
        ? Math.round(
            periodsWithData.reduce((sum, w) => sum + w.complianceRate, 0) /
              periodsWithData.length
          )
        : 0;

    return NextResponse.json({
      weeklyTrends,
      periodMovements,
      topItems,
      overallStats: {
        activeMembers,
        avgComplianceRate,
        totalTransactions: txs.length,
        totalInTx,
        totalOutTx,
        totalAdjTx,
        methodTotals,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
