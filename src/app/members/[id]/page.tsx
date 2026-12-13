import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Flame, Award, Calendar, UserCheck } from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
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

        {/* Identity & Rank Header */}
        <section className="rounded-lg bg-[#191919] red-accent-border p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-lg bg-[#222222] border border-white/10 overflow-hidden flex items-center justify-center shrink-0">
                {member.profileImage ? (
                  <img
                    src={member.profileImage}
                    alt={member.rpNickname}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserCheck className="h-8 w-8 text-[#666666]" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl sm:text-3xl tracking-wider uppercase text-[#F2F0EC]">
                    {member.rpNickname}
                  </h1>
                  <span
                    className={`font-mono text-[10px] px-2 py-0.5 rounded border ${
                      member.status === "ACTIVE"
                        ? "border-[#36B56B]/40 text-[#36B56B] bg-[#36B56B]/10"
                        : "border-[#666666]/40 text-[#999999]"
                    }`}
                  >
                    {member.status}
                  </span>
                </div>
                <p className="font-mono text-xs text-[#999999] mt-1 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#A71924]" />
                  Joined {new Date(member.joinDate).toLocaleDateString("id-ID")}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 sm:text-right">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#999999]">
                  WEEKLY STREAK
                </p>
                <p className="font-mono text-xl font-bold text-[#E4B94D] flex items-center sm:justify-end gap-1">
                  <Flame className="h-4 w-4" />
                  {member.weeklyStreak} Weeks
                </p>
              </div>
            </div>
          </div>

          {/* Hood Rank & XP Progress */}
          <div className="mt-6 pt-5 border-t border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[#E32935]" />
                <span className="font-display text-sm tracking-wider uppercase">
                  Hood Rank: {member.currentRank?.name ?? "New Face"}
                </span>
              </div>
              <span className="font-mono text-xs text-[#999999]">
                {member.totalXp.toLocaleString("id-ID")} XP
                {nextRank && nextThreshold !== null
                  ? ` / ${nextThreshold.toLocaleString("id-ID")} XP → ${nextRank.name}`
                  : " (Top Configured Rank)"}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#222222] overflow-hidden">
              <div
                className="h-full bg-[#A71924] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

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
