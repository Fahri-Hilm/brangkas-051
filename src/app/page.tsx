import React from "react";
import Link from "next/link";
import {
  Users,
  CheckCircle2,
  Clock,
  TrendingUp,
  Package,
  Megaphone,
  Trophy,
} from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { HeroSection } from "@/components/HeroSection";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { SpotlightCard } from "@/components/SpotlightCard";
import { PeriodCountdown } from "@/components/PeriodCountdown";
import {
  RevealOnScroll,
  TextReveal,
  Parallax,
  Magnetic,
} from "@/components/SceneMotion";
import { prisma } from "@/lib/prisma";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { OFFICIAL_CONTRIBUTION_RULES } from "@/lib/rules";
import { LockedStockCard } from "@/components/PublicPageHero";
import { SENSITIVE_PUBLIC_CATEGORIES } from "@/lib/public-inventory";

export const dynamic = "force-dynamic";

async function getPublicHomeData() {
  try {
    const currentPeriod = await ensureCurrentPeriod();
    const [
      activeMembersCount,
      contributions,
      inventoryItems,
      topMembers,
      announcements,
      lockedItems,
      recentVerified,
      streakRecord,
      ranksWithCount,
    ] = await Promise.all([
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.contribution.findMany({
        where: { periodId: currentPeriod.id },
        select: { status: true, method: true },
      }),
      prisma.inventoryItem.findMany({
        where: {
          publicVisible: true,
          category: { notIn: [...SENSITIVE_PUBLIC_CATEGORIES] },
        },
        orderBy: [{ currentQuantity: "desc" }, { name: "asc" }],
        take: 6,
      }),
      prisma.member.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ totalXp: "desc" }, { currentRank: { order: "desc" } }, { weeklyStreak: "desc" }],
        take: 5,
        select: {
          id: true,
          rpNickname: true,
          totalXp: true,
          weeklyStreak: true,
          currentRank: { select: { name: true, badgeColor: true } },
        },
      }),
      prisma.announcement.findMany({
        where: { status: "PUBLISHED" },
        orderBy: { publishedAt: "desc" },
        take: 3,
      }),
      prisma.inventoryItem.findMany({
        where: {
          publicVisible: true,
          category: { in: [...SENSITIVE_PUBLIC_CATEGORIES] },
        },
        select: { id: true, name: true, category: true },
        orderBy: { category: "asc" },
      }),
      prisma.contribution.findMany({
        where: { status: { in: ["COMPLETE", "LATE"] } },
        orderBy: { submittedAt: "desc" },
        take: 10,
        select: {
          method: true,
          quantity: true,
          member: { select: { rpNickname: true } },
        },
      }),
      prisma.member.aggregate({
        where: { status: "ACTIVE" },
        _max: { weeklyStreak: true },
      }),
      prisma.hoodRank.findMany({
        orderBy: { order: "desc" },
        include: {
          _count: {
            select: {
              members: { where: { status: "ACTIVE" } },
            },
          },
        },
      }),
    ]);

    const completedCount = contributions.filter(
      (c) => c.status === "COMPLETE" || c.status === "LATE"
    ).length;
    const pendingCount = contributions.filter(
      (c) => c.status === "PENDING"
    ).length;
    const compliancePct =
      activeMembersCount > 0
        ? Math.round((completedCount / activeMembersCount) * 100)
        : 0;

    return {
      dbConnected: true,
      periodLabel: currentPeriod.label,
      periodEndAt: currentPeriod.endAt.toISOString(),
      activeMembersCount,
      completedCount,
      pendingCount,
      compliancePct,
      methodBreakdown: {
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
      },
      inventoryItems,
      lockedItems,
      tickerItems: recentVerified
        .filter((c) => c.method)
        .map((c) => {
          const rule = OFFICIAL_CONTRIBUTION_RULES[c.method!];
          const amount =
            c.method === "UANG_IC"
              ? `$${c.quantity.toLocaleString("id-ID")} IC`
              : `${c.quantity.toLocaleString("id-ID")} ${rule.unit.split(" ")[0]} ${rule.label}`;
          return `${c.member.rpNickname} +${amount}`;
        }),
      streakRecord: streakRecord._max.weeklyStreak ?? 0,
      topMembers,
      announcements,
      ranksWithCount: ranksWithCount.map((r) => ({
        id: r.id,
        name: r.name,
        order: r.order,
        badgeColor: r.badgeColor,
        count: r._count.members,
      })),
    };
  } catch {
    return {
      dbConnected: false,
      periodLabel: "Asia/Jakarta Weekly Period",
      periodEndAt: null,
      activeMembersCount: 0,
      completedCount: 0,
      pendingCount: 0,
      compliancePct: 0,
      methodBreakdown: { DAUN_KANABIS: 0, MATERIAL: 0, UANG_IC: 0 },
      inventoryItems: [],
      lockedItems: [],
      tickerItems: [],
      streakRecord: 0,
      topMembers: [],
      announcements: [],
      ranksWithCount: [],
    };
  }
}

export default async function HomePage() {
  const data = await getPublicHomeData();
  const maxStock = Math.max(
    1,
    ...data.inventoryItems.map((i) => i.currentQuantity)
  );
  const totalMethodCompleted = Math.max(
    1,
    data.methodBreakdown.DAUN_KANABIS +
      data.methodBreakdown.MATERIAL +
      data.methodBreakdown.UANG_IC
  );

  return (
    <div className="public051 min-h-screen">
      <PublicNav />

      {/* HERO SECTION */}
      <HeroSection
        statusItems={[
          { label: "Periode Berjalan", value: data.periodLabel },
          {
            label: "Kepatuhan Periode Ini",
            value: `${data.compliancePct}% (${data.completedCount}/${data.activeMembersCount})`,
          },
          { label: "Personel Aktif", value: String(data.activeMembersCount) },
          {
            label: "Rekor Streak",
            value: `${data.streakRecord} Minggu`,
          },
        ]}
        tickerItems={data.tickerItems}
      />

      {/* MAIN OVERVIEW CONTENT */}
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-10 pb-24 lg:pb-10 sm:px-6 space-y-10">
        {!data.dbConnected && (
          <div className="rounded-lg border border-[#E4B94D]/40 bg-[#E4B94D]/10 px-4 py-3 text-sm text-[#E4B94D]">
            Database belum terhubung. Atur{" "}
            <code className="font-mono">DATABASE_URL</code> and run{" "}
            <code className="font-mono">npm run db:push && npm run db:seed</code>{" "}
            untuk memuat data keluarga.
          </div>
        )}

        {/* WEEKLY PERIOD & KEY STATS */}
        <section aria-labelledby="family-overview-heading">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
            <div className="border-l-2 border-[#A71924] pl-3">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#E32935]">
                PERIODE MINGGUAN AKTIF
              </p>
              <TextReveal
                as="h2"
                className="font-display text-2xl sm:text-3xl tracking-wider uppercase text-[#F2F0EC]"
              >
                Gambaran Keluarga
              </TextReveal>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded border border-white/10 bg-[#111111] px-3 py-2 font-mono text-xs text-[#A8A5A0]">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#36B56B] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#36B56B]" />
                </span>
                {data.periodLabel}
              </span>
              {data.periodEndAt && (
                <PeriodCountdown endAtIso={data.periodEndAt} compact />
              )}
            </div>
          </div>

          <RevealOnScroll y={22} staggerChildren=".kpi-stat-card">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
              <div className="flex items-center justify-between text-[#A8A5A0] mb-2">
                <span className="font-display text-xs tracking-widest uppercase">
                  Member Aktif
                </span>
                <Users className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F2F0EC]">
                <AnimatedNumber value={data.activeMembersCount} />
              </p>
            </SpotlightCard>

            <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
              <div className="flex items-center justify-between text-[#A8A5A0] mb-2">
                <span className="font-display text-xs tracking-widest uppercase">
                  Completed
                </span>
                <CheckCircle2 className="h-4 w-4 text-[#36B56B]" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#36B56B]">
                <AnimatedNumber value={data.completedCount} />
              </p>
            </SpotlightCard>

            <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
              <div className="flex items-center justify-between text-[#A8A5A0] mb-2">
                <span className="font-display text-xs tracking-widest uppercase">
                  Pending
                </span>
                <Clock className="h-4 w-4 text-[#D94B4B]" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#D94B4B]">
                <AnimatedNumber value={data.pendingCount} />
              </p>
            </SpotlightCard>

            <SpotlightCard className="kpi-stat-card p-4 sm:p-5 red-accent-border">
              <div className="flex items-center justify-between text-[#A8A5A0] mb-2">
                <span className="font-display text-xs tracking-widest uppercase">
                  Compliance
                </span>
                <TrendingUp className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
              </div>
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-bold text-[#F2F0EC]">
                <AnimatedNumber value={data.compliancePct} suffix="%" />
              </p>
              <div className="mt-2 h-1.5 w-full rounded-full bg-[#222222] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#A71924] to-[#E32935] transition-all duration-700"
                  style={{ width: `${data.compliancePct}%` }}
                />
              </div>
            </SpotlightCard>
          </div>
          </RevealOnScroll>

          {/* HOOD RANK DISTRIBUTION STRIP */}
          {data.ranksWithCount.length > 0 && (
            <RevealOnScroll y={20} delayMs={40}>
              <div className="mt-4 rounded-lg bg-[#111111] metal-border p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="font-display text-sm tracking-wider uppercase text-[#F2F0EC]">
                    Struktur Anggota ({data.activeMembersCount} Aktif)
                  </span>
                  <Link
                    href="/members"
                    className="font-mono text-[11px] text-[#E32935] hover:underline"
                  >
                    LIHAT SEMUA →
                  </Link>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {data.ranksWithCount.map((r) => {
                    const pct =
                      data.activeMembersCount > 0
                        ? Math.round((r.count / data.activeMembersCount) * 100)
                        : 0;
                    return (
                      <div
                        key={r.id}
                        className="rounded bg-[#191919] px-3 py-2.5 metal-border"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] text-[#A8A5A0] truncate">
                            {r.name}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: r.badgeColor }}
                          />
                        </div>
                        <p className="font-mono tabular-nums text-lg font-bold text-[#F2F0EC] mt-1">
                          {r.count}{" "}
                          <span className="text-[10px] font-normal text-[#A8A5A0]">
                            ({pct}%)
                          </span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </RevealOnScroll>
          )}
        </section>

        {/* CONTRIBUTION BREAKDOWN + INVENTORY OVERVIEW */}
        <RevealOnScroll y={26} delayMs={60}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Contribution Method Breakdown */}
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-xl tracking-wider uppercase">
                Metode Setoran
              </h3>
              <Magnetic strength={0.18}>
                <Link
                  href="/contributions"
                  className="font-mono text-xs text-[#E32935] hover:underline"
                >
                  LIHAT SEMUA →
                </Link>
              </Magnetic>
            </div>
            <div className="space-y-3">
              {(
                [
                  ["DAUN_KANABIS", data.methodBreakdown.DAUN_KANABIS],
                  ["MATERIAL", data.methodBreakdown.MATERIAL],
                  ["UANG_IC", data.methodBreakdown.UANG_IC],
                ] as const
              ).map(([key, count]) => {
                const rule = OFFICIAL_CONTRIBUTION_RULES[key];
                const sharePct =
                  data.completedCount > 0
                    ? Math.round((count / totalMethodCompleted) * 100)
                    : 0;
                return (
                  <div
                    key={key}
                    className="rounded bg-[#191919] px-4 py-3 metal-border space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-display text-sm tracking-wider uppercase text-[#F2F0EC]">
                          {rule.label}
                        </p>
                        <p className="font-mono text-xs text-[#A8A5A0]">
                          {rule.min === rule.max
                            ? `$${rule.min.toLocaleString("id-ID")} IC`
                            : `${rule.min}–${rule.max} ${rule.unit}`}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <span className="text-lg font-bold text-[#F2F0EC]">
                          {count}
                        </span>
                        <span className="block text-[10px] text-[#A8A5A0]">
                          {sharePct}% share
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#222222] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#A71924] to-[#E32935] transition-all duration-500"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Inventory Overview */}
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#A71924]" />
                <h3 className="font-display text-xl tracking-wider uppercase">
                  Inventory Brangkas
                </h3>
              </div>
              <Magnetic strength={0.18}>
                <Link
                  href="/inventory"
                  className="font-mono text-xs text-[#E32935] hover:underline"
                >
                  DETAIL →
                </Link>
              </Magnetic>
            </div>
            {data.inventoryItems.length === 0 ? (
              <p className="text-sm text-[#9E9A97] py-6 text-center">
                Belum ada stok publik tercatat.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {data.inventoryItems.map((item) => {
                  const barPct = Math.max(
                    4,
                    Math.round((item.currentQuantity / maxStock) * 100)
                  );
                  return (
                    <div
                      key={item.id}
                      className="rounded bg-[#191919] p-3.5 metal-border flex flex-col justify-between gap-2"
                    >
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-[#A8A5A0]">
                          {item.category.replace("_", " ")}
                        </p>
                        <p className="font-display text-base tracking-wide text-[#F2F0EC] mt-0.5 truncate">
                          {item.name}
                        </p>
                        <p className="font-mono tabular-nums text-xl font-bold text-[#F2F0EC] mt-1">
                          {item.currentQuantity.toLocaleString("id-ID")}{" "}
                          <span className="text-xs font-normal text-[#A8A5A0]">
                            {item.unit}
                          </span>
                        </p>
                      </div>
                      <div className="h-1 w-full rounded-full bg-[#222222] overflow-hidden">
                        <div
                          className="h-full bg-[#A71924]"
                          style={{
                            width: `${item.currentQuantity === 0 ? 0 : barPct}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {data.lockedItems.length > 0 && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {data.lockedItems.map((item) => (
                  <LockedStockCard
                    key={item.id}
                    name={item.name}
                    category={item.category}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
        </RevealOnScroll>

        {/* LEADERBOARD PREVIEW + ANNOUNCEMENTS */}
        <RevealOnScroll y={28} delayMs={100}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Leaderboard Preview */}
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#E4B94D]" />
                <h3 className="font-display text-xl tracking-wider uppercase">
                  Podium Kontributor
                </h3>
              </div>
              <Magnetic strength={0.18}>
                <Link
                  href="/leaderboard"
                  className="font-mono text-xs text-[#E32935] hover:underline"
                >
                  STANDINGS →
                </Link>
              </Magnetic>
            </div>
            {data.topMembers.length === 0 ? (
              <p className="text-sm text-[#9E9A97] py-6 text-center">
                Belum ada member aktif.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.topMembers.map((m, idx) => (
                  <Link
                    key={m.id}
                    href={`/members/${m.id}`}
                    className="flex items-center justify-between rounded bg-[#191919] px-4 py-3 metal-border hover:border-[#A71924]/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-display font-bold leading-none ${
                          idx === 0
                            ? "text-4xl text-[#E32935]"
                            : "text-2xl text-[#9E9A97]"
                        }`}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="truncate">
                        <p className="font-medium text-sm text-[#F2F0EC] truncate">
                          {m.rpNickname}
                        </p>
                        <p className="font-mono text-[11px] text-[#B8B3AE]">
                          {m.currentRank?.name ?? "New Face"} • Streak:{" "}
                          {m.weeklyStreak}w
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm font-bold text-[#F2F0EC] shrink-0">
                      {m.totalXp.toLocaleString("id-ID")} XP
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Announcements */}
          <Parallax speed={0.08}>
          <section className="rounded-lg bg-[#111111] metal-border p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="h-5 w-5 text-[#E32935]" />
              <h3 className="font-display text-xl tracking-wider uppercase">
                Pengumuman Publik
              </h3>
            </div>
            {data.announcements.length === 0 ? (
              <p className="text-sm text-[#9E9A97] py-6 text-center">
                Belum ada pengumuman terbit.
              </p>
            ) : (
              <div className="space-y-3">
                {data.announcements.map((a) => (
                  <article
                    key={a.id}
                    className="rounded bg-[#191919] p-4 border-l-2 border-[#A71924]"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#E32935]">
                        {a.category.replace("_", " ")}
                      </span>
                      {a.publishedAt && (
                        <span className="font-mono text-[10px] text-[#9E9A97]">
                          {new Date(a.publishedAt).toLocaleDateString("id-ID")}
                        </span>
                      )}
                    </div>
                    <h4 className="font-display text-base tracking-wide text-[#F2F0EC] mb-1">
                      {a.title}
                    </h4>
                    <p className="text-sm text-[#B8B3AE] leading-relaxed">
                      {a.content}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>
          </Parallax>
        </div>
        </RevealOnScroll>
      </main>

      <footer className="border-t border-white/10 bg-[#080808] py-8 pb-24 lg:pb-8 mt-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A8A5A0] font-mono">
          <span>BRANGKAS 051 — SEX MONEY MURDER</span>
          <span>TIMEZONE: ASIA/JAKARTA (WIB)</span>
        </div>
      </footer>
    </div>
  );
}
