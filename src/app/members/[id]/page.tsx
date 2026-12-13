import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { StreetIdCard } from "@/components/StreetIdCard";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const member = await prisma.member.findUnique({
    where: { id },
    select: {
      id: true,
      rpNickname: true,
      profileImage: true,
      joinDate: true,
      status: true,
      totalXp: true,
      weeklyStreak: true,
      currentRank: true,
      contributions: {
        orderBy: { period: { startAt: "desc" } },
        take: 20,
        select: {
          id: true,
          method: true,
          quantity: true,
          status: true,
          isLate: true,
          submittedAt: true,
          period: { select: { weekKey: true, label: true } },
        },
      },
      rankHistory: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          reason: true,
          createdAt: true,
          previousRank: { select: { name: true } },
          newRank: { select: { name: true } },
        },
      },
    },
  });

  if (!member) {
    notFound();
  }

  const configuredRanks = await prisma.hoodRank.findMany({
    where: { minXp: { not: null } },
    orderBy: { minXp: "asc" },
  });

  const nextRank = configuredRanks.find(
    (r) => (r.minXp ?? 0) > member.totalXp
  );
  const currentThreshold = member.currentRank?.minXp ?? 0;
  const nextThreshold = nextRank?.minXp ?? null;
  const progressPct =
    nextThreshold && nextThreshold > currentThreshold
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((member.totalXp - currentThreshold) /
                (nextThreshold - currentThreshold)) *
                100
            )
          )
        )
      : 100;

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/members"
          className="inline-flex items-center gap-2 font-mono text-xs text-[#999999] hover:text-[#F2F0EC] min-h-[44px]"
        >
          <ArrowLeft className="h-4 w-4" />
          BACK TO DIRECTORY
        </Link>

        {/* Digital 051 Street ID Card */}
        <StreetIdCard
          id={member.id}
          rpNickname={member.rpNickname}
          profileImage={member.profileImage}
          status={member.status}
          joinDateIso={member.joinDate.toISOString()}
          totalXp={member.totalXp}
          weeklyStreak={member.weeklyStreak}
          rankName={member.currentRank?.name ?? "Prospek"}
          rankColor={member.currentRank?.badgeColor ?? "#666666"}
          nextRankName={nextRank?.name ?? null}
          nextThreshold={nextThreshold}
          progressPct={progressPct}
        />

        {/* Contribution History */}
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <h2 className="font-display text-xl tracking-wider uppercase mb-4">
            Contribution History
          </h2>
          {member.contributions.length === 0 ? (
            <p className="text-sm text-[#666666]">No contribution records yet.</p>
          ) : (
            <div className="space-y-2.5">
              {member.contributions.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border"
                >
                  <div>
                    <p className="font-mono text-xs text-[#999999]">
                      {c.period.label}
                    </p>
                    <p className="font-display text-sm tracking-wide text-[#F2F0EC] mt-0.5">
                      {c.method ? c.method.replace("_", " ") : "No submission yet"}
                      {c.quantity > 0
                        ? ` — ${c.quantity.toLocaleString("id-ID")}`
                        : ""}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Rank History */}
        {member.rankHistory.length > 0 && (
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <h2 className="font-display text-xl tracking-wider uppercase mb-4">
              Hood Rank History
            </h2>
            <div className="space-y-2">
              {member.rankHistory.map((rh) => (
                <div
                  key={rh.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
                >
                  <span>
                    {rh.previousRank?.name ?? "None"} →{" "}
                    <strong className="text-[#E32935]">{rh.newRank.name}</strong>
                  </span>
                  <span className="text-[#999999]">{rh.reason}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
