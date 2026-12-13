import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(req: NextRequest) {
  try {
    await requireAuth(["OWNER", "BENDAHARA"]);
    const type = req.nextUrl.searchParams.get("type") || "contributions";

    let csv = "";
    let filename = `brangkas-051-${type}.csv`;

    if (type === "contributions") {
      const rows = await prisma.contribution.findMany({
        orderBy: [{ period: { startAt: "desc" } }, { member: { rpNickname: "asc" } }],
        include: {
          member: { select: { rpNickname: true } },
          period: { select: { weekKey: true, label: true } },
        },
      });
      const header = "Period,Nickname,Method,Quantity,Status,Late,SubmittedAt,VerifiedAt";
      const lines = rows.map((r) =>
        [
          csvCell(r.period.weekKey),
          csvCell(r.member.rpNickname),
          csvCell(r.method ?? "-"),
          csvCell(r.quantity),
          csvCell(r.status),
          csvCell(r.isLate ? "YES" : "NO"),
          csvCell(r.submittedAt?.toISOString() ?? ""),
          csvCell(r.verifiedAt?.toISOString() ?? ""),
        ].join(",")
      );
      csv = [header, ...lines].join("\n");
    } else if (type === "inventory") {
      const rows = await prisma.inventoryTransaction.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          item: { select: { name: true, category: true, unit: true } },
          user: { select: { displayName: true } },
        },
      });
      const header = "Timestamp,Item,Category,Type,Quantity,Unit,Responsible,Description";
      const lines = rows.map((r) =>
        [
          csvCell(r.createdAt.toISOString()),
          csvCell(r.item.name),
          csvCell(r.item.category),
          csvCell(r.txType),
          csvCell(r.quantity),
          csvCell(r.item.unit),
          csvCell(r.user.displayName),
          csvCell(r.description),
        ].join(",")
      );
      csv = [header, ...lines].join("\n");
    } else if (type === "financial") {
      const rows = await prisma.financialTransaction.findMany({
        orderBy: { createdAt: "desc" },
        include: { user: { select: { displayName: true } } },
      });
      const header = "Timestamp,Type,Amount_IC,Category,Status,Responsible,Description";
      const lines = rows.map((r) =>
        [
          csvCell(r.createdAt.toISOString()),
          csvCell(r.txType),
          csvCell(r.amount),
          csvCell(r.category),
          csvCell(r.verificationStatus),
          csvCell(r.user.displayName),
          csvCell(r.description),
        ].join(",")
      );
      csv = [header, ...lines].join("\n");
    } else {
      filename = "brangkas-051-leaderboard.csv";
      const rows = await prisma.member.findMany({
        orderBy: [{ totalXp: "desc" }, { weeklyStreak: "desc" }],
        include: { currentRank: { select: { name: true } } },
      });
      const header = "Nickname,Status,HoodRank,TotalXP,WeeklyStreak,JoinDate";
      const lines = rows.map((r) =>
        [
          csvCell(r.rpNickname),
          csvCell(r.status),
          csvCell(r.currentRank?.name ?? "Unranked"),
          csvCell(r.totalXp),
          csvCell(r.weeklyStreak),
          csvCell(r.joinDate.toISOString()),
        ].join(",")
      );
      csv = [header, ...lines].join("\n");
    }

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
