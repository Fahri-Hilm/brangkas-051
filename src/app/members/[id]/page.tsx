import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AchievementBadges } from "@/components/AchievementBadges";
import { EmptyState } from "@/components/EmptyState";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { StreetIdCard } from "@/components/StreetIdCard";
import { TiltCard } from "@/components/TiltCard";
import { deriveAchievements } from "@/lib/achievements";
import { shapeOgProfile } from "@/lib/og-profile";
import { prisma } from "@/lib/prisma";
import { rankDisplayLabel } from "@/lib/rank-labels";
import { enforceMemberGatePage } from "@/lib/member-gate-server";
import {
  getJakartaWeekBounds,
  OFFICIAL_CONTRIBUTION_RULES,
} from "@/lib/rules";

export const dynamic = "force-dynamic";

/**
 * Share metadata from public-safe fields only (nickname, rank, XP,
 * streak). `images` is intentionally omitted so the colocated
 * opengraph-image / twitter-image file conventions supply the card.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  let member: {
    rpNickname: string;
    totalXp: number;
    weeklyStreak: number;
    status: string;
    currentRank: { name: string } | null;
  } | null = null;
  try {
    member = await prisma.member.findUnique({
      where: { id },
      select: {
        rpNickname: true,
        totalXp: true,
        weeklyStreak: true,
        status: true,
        currentRank: { select: { name: true } },
      },
    });
  } catch {
    member = null;
  }

  const og = shapeOgProfile(
    member
      ? {
          rpNickname: member.rpNickname,
          rankName: rankDisplayLabel(member.currentRank?.name),
          totalXp: member.totalXp,
          weeklyStreak: member.weeklyStreak,
          status: member.status,
        }
      : null
  );

  return {
    title: og.title,
    description: og.description,
    openGraph: {
      title: og.title,
      description: og.description,
      type: "profile",
      locale: "id_ID",
      siteName: "BRANGKAS 051",
    },
    twitter: {
      card: "summary_large_image",
      title: og.title,
      description: og.description,
    },
  };
}

function formatQuantity(
  method: keyof typeof OFFICIAL_CONTRIBUTION_RULES,
  quantity: number
): string {
  const formatted = quantity.toLocaleString("id-ID");
  if (method === "UANG_IC") return `$${formatted} IC`;
  return `${formatted} ${OFFICIAL_CONTRIBUTION_RULES[method].unit}`;
}

function formatDateId(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

export default async function MemberProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await enforceMemberGatePage("/members");
  const { id } = await params;

  // Public-safe select only: no proofUrl/proof image, notes,
  // recordedBy/verifiedBy, privateNotes, or account fields.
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
          creditApplied: true,
          creditEarned: true,
          status: true,
          isLate: true,
          submittedAt: true,
          period: { select: { weekKey: true, label: true } },
        },
      },
      credits: {
        select: { method: true, balance: true },
      },
      creditTransactions: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          method: true,
          txType: true,
          delta: true,
          balanceAfter: true,
          reason: true,
          createdAt: true,
        },
      },
      xpHistory: {
        orderBy: { createdAt: "desc" },
        take: 80,
        select: {
          amount: true,
          period: { select: { weekKey: true, label: true, startAt: true } },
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

  // XP earned per period (real xpHistory), latest 8 periods, oldest first.
  const xpByPeriod = new Map<
    string,
    { label: string; weekKey: string; startAt: number; xp: number }
  >();
  for (const tx of member.xpHistory) {
    const key = tx.period?.weekKey ?? "lainnya";
    const existing = xpByPeriod.get(key);
    if (existing) {
      existing.xp += tx.amount;
    } else {
      xpByPeriod.set(key, {
        label: tx.period?.label ?? "Penyesuaian XP",
        weekKey: tx.period?.weekKey ?? "—",
        startAt: tx.period?.startAt.getTime() ?? 0,
        xp: tx.amount,
      });
    }
  }
  const xpChart = [...xpByPeriod.values()]
    .sort((a, b) => b.startAt - a.startAt)
    .slice(0, 8)
    .reverse();
  const xpChartMax = Math.max(1, ...xpChart.map((p) => p.xp));
  const completedCount = member.contributions.filter(
    (c) => c.status === "COMPLETE"
  ).length;

  // Achievement inputs from stored data only (public-safe aggregates:
  // counts and XP-reward sums, no proof/notes/account fields). Verified
  // means COMPLETE/LATE, matching the rest of the app. Top-contributor
  // flags rank XP reward earned in the period (WEEKLY/LATE reward only,
  // never owner adjustments); ties share the badge.
  const bounds = getJakartaWeekBounds();
  const [verifiedCount, lateVerifiedCount, recentPeriods] =
    await Promise.all([
      prisma.contribution.count({
        where: { memberId: member.id, status: { in: ["COMPLETE", "LATE"] } },
      }),
      prisma.contribution.count({
        where: {
          memberId: member.id,
          status: { in: ["COMPLETE", "LATE"] },
          isLate: true,
        },
      }),
      prisma.contributionPeriod.findMany({
        where: { startAt: { lte: bounds.startAt } },
        orderBy: { startAt: "desc" },
        take: 2,
        select: { id: true, weekKey: true, label: true },
      }),
    ]);
  const currentPeriod =
    recentPeriods[0]?.weekKey === bounds.weekKey ? recentPeriods[0] : null;
  const previousPeriod = currentPeriod
    ? (recentPeriods[1] ?? null)
    : (recentPeriods[0] ?? null);
  const topPeriodIds = [currentPeriod, previousPeriod]
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .map((p) => p.id);
  const periodXp =
    topPeriodIds.length > 0
      ? await prisma.xpTransaction.groupBy({
          by: ["periodId", "memberId"],
          where: {
            periodId: { in: topPeriodIds },
            txType: { in: ["WEEKLY_REWARD", "LATE_REWARD"] },
          },
          _sum: { amount: true },
        })
      : [];
  const memberId = member.id;
  function isTopContributor(period: { id: string } | null): boolean {
    if (!period) return false;
    const rows = periodXp.filter((r) => r.periodId === period.id);
    const mine =
      rows.find((r) => r.memberId === memberId)?._sum.amount ?? 0;
    if (mine <= 0) return false;
    return rows.every((r) => (r._sum.amount ?? 0) <= mine);
  }
  const achievements = deriveAchievements({
    weeklyStreak: member.weeklyStreak,
    verifiedCount,
    lateVerifiedCount,
    isTopContributorCurrentPeriod: isTopContributor(currentPeriod),
    isTopContributorPreviousPeriod: isTopContributor(previousPeriod),
  });

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
        <Link
          href="/members"
          className="inline-flex items-center gap-2 font-mono text-xs text-[#B8B3AE] hover:text-[#F2F0EC] min-h-[44px]"
        >
          <ArrowLeft className="h-4 w-4" />
          KEMBALI KE DAFTAR MEMBER
        </Link>

        {/* Digital 051 Street ID Card with hover tilt */}
        <TiltCard>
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
        </TiltCard>

        {/* Achievement badges derived from stored data only */}
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <h2 className="font-display text-xl tracking-wider uppercase mb-1">
            Pencapaian
          </h2>
          <p className="text-xs leading-relaxed text-[#B8B3AE] mb-5">
            Dihitung dari data tersimpan: streak berjalan saat ini, setoran
            terverifikasi (COMPLETE/LATE) sepanjang masa, dan XP reward
            setoran per periode untuk badge Top — seri diakui bersama.
            {currentPeriod
              ? ` Periode ini: ${currentPeriod.label}.`
              : ""}
            {previousPeriod
              ? ` Periode lalu: ${previousPeriod.label}.`
              : ""}{" "}
            Badge hanya penanda, tanpa XP atau denda tambahan.
          </p>
          <AchievementBadges badges={achievements} />
        </section>

        {/* XP per period chart (CSS bars, real history) */}
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <h2 className="font-display text-xl tracking-wider uppercase mb-1">
            Grafik XP per Periode
          </h2>
          <p className="text-xs text-[#B8B3AE] mb-5">
            XP yang diperoleh pada {xpChart.length} periode terakhir.
          </p>
          {xpChart.length === 0 ? (
            <EmptyState
              title="Belum Ada XP"
              description="XP akan tercatat di sini setelah setoran mingguan terverifikasi."
            />
          ) : (
            <div
              className="flex items-end gap-2 sm:gap-3"
              role="img"
              aria-label={`Grafik XP per periode: ${xpChart
                .map((p) => `${p.label} ${p.xp} XP`)
                .join(", ")}`}
            >
              {xpChart.map((p) => (
                <div
                  key={p.weekKey}
                  className="flex min-w-0 flex-1 flex-col items-center gap-2"
                  title={`${p.label}: ${p.xp.toLocaleString("id-ID")} XP`}
                >
                  <span className="font-mono text-[11px] font-semibold text-[#F2F0EC]">
                    {p.xp.toLocaleString("id-ID")}
                  </span>
                  <div className="flex h-32 w-full items-end rounded bg-[#191919] metal-border sm:h-40">
                    <div
                      className="w-full rounded-b bg-gradient-to-t from-[#A71924] to-[#E32935]"
                      style={{
                        height: `${Math.max(4, Math.round((p.xp / xpChartMax) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="w-full truncate text-center font-mono text-[10px] text-[#B8B3AE]">
                    {p.weekKey}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Contribution History */}
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl tracking-wider uppercase">
              Riwayat Setoran
            </h2>
            {member.contributions.length > 0 && (
              <p className="font-mono text-xs text-[#B8B3AE]">
                {completedCount} selesai dari {member.contributions.length}{" "}
                periode terakhir
              </p>
            )}
          </div>
          {member.contributions.length === 0 ? (
            <EmptyState
              title="Belum Ada Setoran"
              description="Riwayat setoran mingguan member ini akan muncul di sini."
            />
          ) : (
            <div className="space-y-2.5">
              {member.contributions.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded bg-[#191919] px-4 py-3 metal-border"
                >
                  <div>
                    <p className="font-mono text-xs text-[#B8B3AE]">
                      {c.period.label}
                      {c.submittedAt
                        ? ` · dikirim ${formatDateId(c.submittedAt)}`
                        : ""}
                    </p>
                    <p className="font-display text-sm tracking-wide text-[#F2F0EC] mt-0.5">
                      {c.method
                        ? OFFICIAL_CONTRIBUTION_RULES[c.method].label
                        : "Belum ada setoran"}
                      {c.method && c.quantity > 0
                        ? ` — ${formatQuantity(c.method, c.quantity)}`
                        : ""}
                      {c.creditApplied > 0 && (
                        <span className="ml-2 rounded bg-[#2B1D08] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FDE68A]">
                          Kredit {c.creditApplied.toLocaleString("id-ID")}
                        </span>
                      )}
                      {c.creditEarned > 0 && (
                        <span className="ml-2 rounded bg-[#0F291A] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#86EFAC]">
                          +Kredit {c.creditEarned.toLocaleString("id-ID")}
                        </span>
                      )}
                      {c.isLate && (
                        <span className="ml-2 rounded bg-[#2D1608] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FDBA74]">
                          Terlambat
                        </span>
                      )}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>
              ))}
            </div>
          )}
        </section>


        {/* Kredit Kelebihan Setoran */}
        <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
          <h2 className="font-display text-xl tracking-wider uppercase mb-1">
            Kredit Kelebihan Setoran
          </h2>
          <p className="text-xs text-[#B8B3AE] mb-4">
            Kelebihan Material/Daun Kanabis di atas kuota jadi kredit dan
            otomatis menutup kuota minggu berikutnya. Uang IC tidak pakai
            kredit.
          </p>
          <div className="flex flex-wrap gap-2">
            {(["MATERIAL", "DAUN_KANABIS"] as const).map((method) => {
              const balance =
                member.credits.find((c) => c.method === method)?.balance ?? 0;
              return (
                <span
                  key={method}
                  className="rounded bg-[#191919] px-3 py-2 font-mono text-xs metal-border"
                >
                  {OFFICIAL_CONTRIBUTION_RULES[method].label}:{" "}
                  <strong className="text-[#E4B94D]">
                    {balance.toLocaleString("id-ID")}
                  </strong>
                </span>
              );
            })}
          </div>
          {member.creditTransactions.length > 0 && (
            <div className="mt-4 space-y-2">
              {member.creditTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
                >
                  <span>
                    <strong
                      className={
                        tx.delta >= 0 ? "text-[#22C55E]" : "text-[#E32935]"
                      }
                    >
                      {tx.delta >= 0 ? "+" : ""}
                      {tx.delta.toLocaleString("id-ID")}
                    </strong>{" "}
                    {OFFICIAL_CONTRIBUTION_RULES[tx.method].label} · saldo{" "}
                    {tx.balanceAfter.toLocaleString("id-ID")}
                    <span className="text-[#B8B3AE]">
                      {" "}
                      · {formatDateId(tx.createdAt)}
                    </span>
                  </span>
                  <span className="text-[#B8B3AE]">{tx.reason}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Rank History */}
        {member.rankHistory.length > 0 && (
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <h2 className="font-display text-xl tracking-wider uppercase mb-4">
              Riwayat Rank
            </h2>
            <div className="space-y-2">
              {member.rankHistory.map((rh) => (
                <div
                  key={rh.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded bg-[#191919] px-4 py-3 metal-border text-xs font-mono"
                >
                  <span>
                    {rh.previousRank ? rankDisplayLabel(rh.previousRank.name) : "Awal"} →{" "}
                    <strong className="text-[#E32935]">{rankDisplayLabel(rh.newRank.name)}</strong>
                    <span className="text-[#B8B3AE]">
                      {" "}
                      · {formatDateId(rh.createdAt)}
                    </span>
                  </span>
                  <span className="text-[#B8B3AE]">{rh.reason}</span>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
