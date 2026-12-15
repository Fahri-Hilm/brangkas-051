import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { handleApiError } from "@/lib/api-helpers";

const PRIVILEGED_ROLES = ["OWNER", "BENDAHARA"] as const;

/**
 * Logs Brankas timeline (dashboard-only). Filters: member, action, category.
 * IC names are matched to website members by rpNickname when possible;
 * SIMPAN totals are an insight only — never official contributions.
 */
export async function GET(req: NextRequest) {
  try {
    await requireAuth([...PRIVILEGED_ROLES]);
    const params = req.nextUrl.searchParams;
    const member = params.get("member")?.trim();
    const action = params.get("action")?.trim();
    const category = params.get("category")?.trim();

    const [logs, members] = await Promise.all([
      prisma.vaultLogEntry.findMany({
        where: {
          ...(member ? { memberName: member } : {}),
          ...(action === "SIMPAN" || action === "AMBIL" ? { action } : {}),
          ...(category ? { category } : {}),
        },
        orderBy: { occurredAt: "desc" },
        take: 300,
        select: {
          id: true,
          occurredAt: true,
          memberName: true,
          action: true,
          category: true,
          detail: true,
        },
      }),
      prisma.member.findMany({ select: { id: true, rpNickname: true, status: true } }),
    ]);

    const memberByIc = new Map(
      members.map((m) => [m.rpNickname.toLowerCase(), m])
    );
    const enriched = logs.map((log) => {
      const matched = memberByIc.get(log.memberName.toLowerCase());
      return {
        ...log,
        matchedMember: matched
          ? { id: matched.id, rpNickname: matched.rpNickname, status: matched.status }
          : null,
      };
    });

    const simpanByMember = new Map<string, number>();
    for (const log of logs) {
      if (log.action === "SIMPAN") {
        simpanByMember.set(log.memberName, (simpanByMember.get(log.memberName) ?? 0) + 1);
      }
    }
    const facets = await prisma.vaultLogEntry.groupBy({
      by: ["memberName", "category"],
      _count: { _all: true },
    });

    return NextResponse.json(
      {
        logs: enriched,
        simpanInsight: [...simpanByMember.entries()]
          .map(([memberName, simpanCount]) => ({
            memberName,
            simpanCount,
            matched: memberByIc.has(memberName.toLowerCase()),
          }))
          .sort((a, b) => b.simpanCount - a.simpanCount),
        members: [...new Set(facets.map((f) => f.memberName))].sort(),
        categories: [
          ...new Set(facets.map((f) => f.category).filter(Boolean) as string[]),
        ].sort(),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
