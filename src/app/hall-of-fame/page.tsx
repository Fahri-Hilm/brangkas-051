import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  BadgeCheck,
  Coins,
  Crown,
  Flame,
  Leaf,
  Package,
  Percent,
  Timer,
  Trophy,
  UserCheck,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PublicNav } from "@/components/PublicNav";
import { PublicPageHero } from "@/components/PublicPageHero";
import { RevealOnScroll } from "@/components/SceneMotion";
import { enforceMemberGatePage } from "@/lib/member-gate-server";
import { prisma } from "@/lib/prisma";
import { rankDisplayLabel } from "@/lib/rank-labels";
import { formatCurrencyIc } from "@/lib/rules";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Hall of Fame — BRANGKAS 051",
  description:
    "Rekor sepanjang masa BRANGKAS 051: podium XP, streak berjalan terpanjang, setoran terverifikasi terbanyak, dan kepatuhan tertinggi.",
};

/** Minimum obligated periods before a compliance record can be held. */
const COMPLIANCE_MIN_OBLIGATED = 4;

type ContributionMethodName = "DAUN_KANABIS" | "MATERIAL" | "UANG_IC";

interface MemberStats {
  id: string;
  rpNickname: string;
  profileImage: string | null;
  status: string;
  totalXp: number;
  weeklyStreak: number;
  rankName: string;
  rankColor: string;
  verifiedCount: number;
  onTimeVerifiedCount: number;
  obligatedCount: number;
  verifiedTotals: Record<ContributionMethodName, number>;
}

interface RecordEntry {
  id: string;
  title: string;
  note: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  holders: MemberStats[];
  valueLabel: string;
}

/**
 * Picks every member tied at the maximum value. Returns null when the
 * best value is not positive, so an all-zero category shows no fake
 * record holder.
 */
function pickRecord(
  stats: MemberStats[],
  valueOf: (m: MemberStats) => number,
  eligible: (m: MemberStats) => boolean = () => true
): { holders: MemberStats[]; value: number } | null {
  const candidates = stats.filter(eligible);
  if (candidates.length === 0) return null;
  const value = Math.max(...candidates.map(valueOf));
  if (value <= 0) return null;
  const holders = candidates
    .filter((m) => valueOf(m) === value)
    .sort((a, b) => a.rpNickname.localeCompare(b.rpNickname));
  return { holders, value };
}

function compliancePct(m: MemberStats): number {
  return m.obligatedCount === 0
    ? 0
    : (m.verifiedCount / m.obligatedCount) * 100;
}

export default async function HallOfFamePage() {
  // Member area: per-member records require the access code (or an
  // OWNER/BENDAHARA session), same as the personnel directory.
  await enforceMemberGatePage("/hall-of-fame");
  // Member-safe selects only: nickname, avatar, status, XP, streak, rank
  // and contribution aggregates. No proof, notes, or account fields.
  const [members, contributionGroups, periodCount] = await Promise.all([
    prisma.member.findMany({
      select: {
        id: true,
        rpNickname: true,
        profileImage: true,
        status: true,
        totalXp: true,
        weeklyStreak: true,
        currentRank: { select: { name: true, badgeColor: true } },
      },
    }),
    prisma.contribution.groupBy({
      by: ["memberId", "status", "method", "isLate"],
      _count: { _all: true },
      _sum: { quantity: true },
    }),
    prisma.contributionPeriod.count(),
  ]);

  const statsById = new Map<string, MemberStats>(
    members.map((m) => [
      m.id,
      {
        id: m.id,
        rpNickname: m.rpNickname,
        profileImage: m.profileImage,
        status: m.status,
        totalXp: m.totalXp,
        weeklyStreak: m.weeklyStreak,
        rankName: m.currentRank?.name ?? "Prospek",
        rankColor: m.currentRank?.badgeColor ?? "#9E9A97",
        verifiedCount: 0,
        onTimeVerifiedCount: 0,
        obligatedCount: 0,
        verifiedTotals: { DAUN_KANABIS: 0, MATERIAL: 0, UANG_IC: 0 },
      },
    ])
  );

  for (const group of contributionGroups) {
    const stats = statsById.get(group.memberId);
    if (!stats) continue;
    const count = group._count._all;
    // INACTIVE rows carry no obligation and are excluded from compliance.
    if (group.status !== "INACTIVE") stats.obligatedCount += count;
    // Verified means COMPLETE/LATE, matching the rest of the app.
    if (group.status === "COMPLETE" || group.status === "LATE") {
      stats.verifiedCount += count;
      if (!group.isLate) stats.onTimeVerifiedCount += count;
      if (group.method) {
        stats.verifiedTotals[group.method] += group._sum.quantity ?? 0;
      }
    }
  }

  const stats = [...statsById.values()];
  const totalVerified = stats.reduce((sum, m) => sum + m.verifiedCount, 0);
  const totalXp = stats.reduce((sum, m) => sum + m.totalXp, 0);

  // Podium basis: total XP sepanjang masa. Ties break by current streak,
  // then verified count, then name — stated on the page.
  const podium = [...stats]
    .sort(
      (a, b) =>
        b.totalXp - a.totalXp ||
        b.weeklyStreak - a.weeklyStreak ||
        b.verifiedCount - a.verifiedCount ||
        a.rpNickname.localeCompare(b.rpNickname)
    )
    .slice(0, 3)
    .filter((m) => m.totalXp > 0);
  // Visual order 2-1-3 on wider screens; DOM order stays 1-2-3.
  const podiumOrderClass = ["sm:order-2", "sm:order-1", "sm:order-3"];

  const recordDefs: Array<{
    id: string;
    title: string;
    note: string;
    icon: RecordEntry["icon"];
    valueOf: (m: MemberStats) => number;
    eligible?: (m: MemberStats) => boolean;
    format: (value: number, holder: MemberStats) => string;
  }> = [
    {
      id: "streak",
      title: "Streak Berjalan Terpanjang",
      note: "Streak saat ini — database tidak menyimpan rekor streak historis.",
      icon: Flame,
      valueOf: (m) => m.weeklyStreak,
      format: (v) => `${v.toLocaleString("id-ID")} minggu`,
    },
    {
      id: "xp",
      title: "XP Tertinggi Sepanjang Masa",
      note: "Total XP tersimpan pada member.",
      icon: Crown,
      valueOf: (m) => m.totalXp,
      format: (v) => `${v.toLocaleString("id-ID")} XP`,
    },
    {
      id: "verified-count",
      title: "Setoran Terverifikasi Terbanyak",
      note: "Setoran berstatus COMPLETE/LATE sepanjang masa.",
      icon: BadgeCheck,
      valueOf: (m) => m.verifiedCount,
      format: (v) => `${v.toLocaleString("id-ID")} setoran`,
    },
    {
      id: "on-time",
      title: "Setoran Tepat Waktu Terbanyak",
      note: "Setoran terverifikasi yang tidak ditandai terlambat.",
      icon: Timer,
      valueOf: (m) => m.onTimeVerifiedCount,
      format: (v) => `${v.toLocaleString("id-ID")} setoran`,
    },
    {
      id: "uang-ic",
      title: "Total Uang IC Terverifikasi",
      note: "Hanya metode Uang IC — satuan antarmetode tidak dicampur.",
      icon: Coins,
      valueOf: (m) => m.verifiedTotals.UANG_IC,
      format: (v) => formatCurrencyIc(v),
    },
    {
      id: "daun-kanabis",
      title: "Total Daun Kanabis Terverifikasi",
      note: "Hanya metode Daun Kanabis (gram / pcs).",
      icon: Leaf,
      valueOf: (m) => m.verifiedTotals.DAUN_KANABIS,
      format: (v) => `${v.toLocaleString("id-ID")} gram / pcs`,
    },
    {
      id: "material",
      title: "Total Material Terverifikasi",
      note: "Hanya metode Material (pcs).",
      icon: Package,
      valueOf: (m) => m.verifiedTotals.MATERIAL,
      format: (v) => `${v.toLocaleString("id-ID")} pcs`,
    },
    {
      id: "compliance",
      title: "Kepatuhan Terverifikasi Tertinggi",
      note: `Setoran terverifikasi dibagi periode wajib (di luar INACTIVE), minimal ${COMPLIANCE_MIN_OBLIGATED} periode wajib.`,
      icon: Percent,
      valueOf: compliancePct,
      eligible: (m) => m.obligatedCount >= COMPLIANCE_MIN_OBLIGATED,
      format: (v, holder) =>
        `${Math.round(v)}% (${holder.verifiedCount}/${holder.obligatedCount})`,
    },
  ];

  const records: RecordEntry[] = recordDefs.flatMap((def) => {
    const picked = pickRecord(stats, def.valueOf, def.eligible);
    if (!picked) return [];
    return [
      {
        id: def.id,
        title: def.title,
        note: def.note,
        icon: def.icon,
        holders: picked.holders,
        valueLabel: def.format(picked.value, picked.holders[0]),
      },
    ];
  });

  return (
    <div className="public051 min-h-screen">
      <PublicNav variant="portofolio" />
      <main
        id="main-content"
        className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6 lg:pb-10"
      >
        <PublicPageHero
          kicker="051 Hall of Fame"
          title="Dinding"
          accent="Rekor"
          description="Rekor sepanjang masa dari data tersimpan: podium XP, streak berjalan, setoran terverifikasi, dan kepatuhan. Seri diakui bersama — semua pemegang rekor ditampilkan."
        />

        <section
          aria-label="Ringkasan sepanjang masa"
          className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {[
            { label: "Member tercatat", value: stats.length },
            { label: "Periode setoran", value: periodCount },
            { label: "Setoran terverifikasi", value: totalVerified },
            { label: "Total XP member", value: totalXp },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-4"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                {item.label}
              </p>
              <p className="font-mono mt-1 text-2xl font-bold tabular-nums text-[#F2EFE9]">
                {item.value.toLocaleString("id-ID")}
              </p>
            </div>
          ))}
        </section>

        {stats.length === 0 ? (
          <section className="mt-8 rounded-lg border border-[#2E2C2B] bg-[#141414] p-6">
            <EmptyState
              title="Belum Ada Member"
              description="Rekor akan muncul setelah member dan setoran terverifikasi tercatat."
            />
          </section>
        ) : (
          <>
            {podium.length > 0 && (
              <RevealOnScroll y={26}>
                <section aria-label="Podium Hall of Fame" className="mt-10">
                  <h2 className="font-display flex items-center gap-2 text-2xl uppercase tracking-wide">
                    <Trophy
                      className="h-5 w-5 text-[#E32935]"
                      aria-hidden="true"
                    />
                    Podium Sepanjang Masa
                  </h2>
                  <p className="mt-1 font-mono text-xs text-[#9E9A97]">
                    Dasar peringkat: total XP sepanjang masa. Seri diurutkan
                    dari streak berjalan, lalu jumlah setoran terverifikasi.
                  </p>
                  <div className="mt-5 grid grid-cols-1 items-end gap-4 sm:grid-cols-3">
                    {podium.map((m, idx) => {
                      const champion = idx === 0;
                      return (
                        <Link
                          key={m.id}
                          href={`/members/${m.id}`}
                          className={`pub-diagonal pub-glow-card relative overflow-hidden rounded-lg border p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D] ${podiumOrderClass[idx]} ${
                            champion
                              ? "border-[#E4B94D]/70 bg-[#410005]/60 sm:-translate-y-4"
                              : "border-[#2E2C2B] bg-[#191919]"
                          }`}
                        >
                          <span
                            className={`font-display block font-bold leading-none ${
                              champion
                                ? "text-8xl text-[#E4B94D]"
                                : "text-6xl text-[#524E4C]"
                            }`}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          {champion && (
                            <span className="mt-2 inline-block rounded border border-[#E4B94D]/60 bg-[#A71924] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#F2EFE9]">
                              051 Top Sepanjang Masa
                            </span>
                          )}
                          <span className="mx-auto mt-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#222222]">
                            {m.profileImage ? (
                              <>
                                {/* Profile images are arbitrary member-supplied URLs, so Next Image remote patterns cannot cover them safely. */}
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={m.profileImage}
                                  alt={m.rpNickname}
                                  className="h-full w-full object-cover"
                                />
                              </>
                            ) : (
                              <UserCheck
                                className="h-6 w-6 text-[#9E9A97]"
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="font-display mt-3 block truncate text-2xl uppercase tracking-wide text-[#F2EFE9]">
                            {m.rpNickname}
                          </span>
                          <span className="font-mono mt-1 block text-xs text-[#9E9A97]">
                            <span
                              className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                              style={{ backgroundColor: m.rankColor }}
                            />
                            {rankDisplayLabel(m.rankName)} · Streak {m.weeklyStreak} minggu ·{" "}
                            {m.verifiedCount} terverifikasi
                          </span>
                          <span className="font-mono mt-3 block text-xl font-bold tabular-nums text-[#F2EFE9]">
                            {m.totalXp.toLocaleString("id-ID")} XP
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              </RevealOnScroll>
            )}

            <RevealOnScroll y={24}>
              <section aria-label="Dinding rekor" className="mt-12">
                <h2 className="font-display text-2xl uppercase tracking-wide">
                  Dinding Rekor
                </h2>
                <p className="mt-1 font-mono text-xs text-[#9E9A97]">
                  Terverifikasi berarti berstatus COMPLETE/LATE. Total
                  per metode dipisah karena satuannya berbeda.
                </p>
                {records.length === 0 ? (
                  <div className="mt-5 rounded-lg border border-[#2E2C2B] bg-[#141414] p-6">
                    <EmptyState
                      title="Belum Ada Rekor"
                      description="Rekor muncul setelah ada XP, streak, atau setoran terverifikasi yang tercatat."
                    />
                  </div>
                ) : (
                  <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {records.map((record) => {
                      const Icon = record.icon;
                      return (
                        <li
                          key={record.id}
                          className="pub-glow-card rounded-lg border border-[#2E2C2B] bg-[#191919] p-5"
                        >
                          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
                            <Icon className="h-4 w-4" aria-hidden={true} />
                            {record.title}
                          </p>
                          <p className="font-mono mt-3 text-2xl font-bold tabular-nums text-[#F2EFE9]">
                            {record.valueLabel}
                          </p>
                          <p className="font-display mt-2 text-lg uppercase tracking-wide text-[#F2EFE9]">
                            {record.holders.map((holder, i) => (
                              <React.Fragment key={holder.id}>
                                {i > 0 && (
                                  <span className="text-[#9E9A97]"> · </span>
                                )}
                                <Link
                                  href={`/members/${holder.id}`}
                                  className="rounded hover:text-[#E32935] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935]"
                                >
                                  {holder.rpNickname}
                                </Link>
                              </React.Fragment>
                            ))}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-[#9E9A97]">
                            {rankDisplayLabel(record.holders[0].rankName)}
                            {record.holders.length > 1
                              ? ` · seri ${record.holders.length} member`
                              : ""}
                          </p>
                          <p className="mt-3 text-xs leading-relaxed text-[#9E9A97]">
                            {record.note}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </RevealOnScroll>

            <section className="mt-10 flex flex-col gap-3 rounded-lg border border-[#2E2C2B] bg-[#141414] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <p className="max-w-xl text-sm leading-relaxed text-[#9E9A97]">
                Mau lihat peringkat per periode atau Street ID tiap member?
                Lanjut ke papan kehormatan dan direktori personel.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/leaderboard"
                  className="inline-flex min-h-[44px] items-center rounded bg-[#A71924] px-4 py-2.5 font-display text-xs uppercase tracking-widest text-[#F2EFE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]"
                >
                  Papan Kehormatan
                </Link>
                <Link
                  href="/members"
                  className="inline-flex min-h-[44px] items-center rounded border border-[#2E2C2B] bg-[#191919] px-4 py-2.5 font-display text-xs uppercase tracking-widest text-[#F2EFE9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E32935] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0D0D0D]"
                >
                  Direktori Personel
                </Link>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
