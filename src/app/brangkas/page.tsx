import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Megaphone,
  Package,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { PublicNav } from "@/components/PublicNav";
import { HeroSection } from "@/components/HeroSection";
import { IntroEmblem } from "@/components/IntroEmblem";
import { CursorEmberCanvas } from "@/components/CursorEmberCanvas";
import { DeadlineModePanel } from "@/components/DeadlineModePanel";
import { LiveActivityFeed } from "@/components/LiveActivityFeed";
import { OfficialLogo } from "@/components/OfficialLogo";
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
import { rankDisplayLabel } from "@/lib/rank-labels";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { OFFICIAL_CONTRIBUTION_RULES } from "@/lib/rules";
import { computeWeeklyRecap } from "@/lib/treasurer-ops";
import { LockedStockCard } from "@/components/PublicPageHero";
import { SENSITIVE_PUBLIC_CATEGORIES } from "@/lib/public-inventory";
import { enforceMemberGatePage } from "@/lib/member-gate-server";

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
      previousRecap,
    ] = await Promise.all([
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.contribution.findMany({
        where: { periodId: currentPeriod.id },
        select: {
          status: true,
          method: true,
          member: {
            select: {
              rpNickname: true,
              status: true,
              currentRank: { select: { name: true } },
            },
          },
        },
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
      (async () => {
        const previousPeriod = await prisma.contributionPeriod.findFirst({
          where: { endAt: { lt: currentPeriod.startAt } },
          orderBy: { endAt: "desc" },
          select: { id: true, label: true },
        });
        if (!previousPeriod) return null;
        const rows = await prisma.contribution.findMany({
          where: { periodId: previousPeriod.id },
          select: {
            status: true,
            method: true,
            quantity: true,
            member: { select: { rpNickname: true, weeklyStreak: true } },
          },
        });
        return {
          label: previousPeriod.label,
          recap: computeWeeklyRecap(
            rows.map((row) => ({
              status: row.status,
              method: row.method,
              quantity: row.quantity,
              memberName: row.member.rpNickname,
              weeklyStreak: row.member.weeklyStreak,
            }))
          ),
        };
      })(),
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
      // Display names only, for the Mode Tutup Buku focus list.
      belumSetor: contributions
        .filter(
          (c) =>
            c.member.status === "ACTIVE" &&
            (c.status === "PENDING" || c.status === "REVIEW")
        )
        .map((c) => ({
          name: c.member.rpNickname,
          status: c.status,
          rankName: c.member.currentRank?.name ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name)),
      previousRecap,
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
      belumSetor: [],
      previousRecap: null,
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

function ChapterHeading({
  index,
  kicker,
  title,
  description,
  headingId,
}: {
  index: string;
  kicker: string;
  title: string;
  description: string;
  headingId: string;
}) {
  return (
    <div className="mb-6 flex items-start gap-4">
      <span
        aria-hidden="true"
        className="pub-outline-text shrink-0 font-display text-5xl font-bold leading-none sm:text-6xl"
      >
        {index}
      </span>
      <div className="min-w-0 border-l-2 border-[#A71924] pl-4">
        <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#E32935]">
          {kicker}
        </p>
        <TextReveal
          as="h2"
          className="font-display text-3xl uppercase tracking-wider text-[#F2F0EC] sm:text-4xl"
        >
          <span id={headingId}>{title}</span>
        </TextReveal>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#B8B3AE]">
          {description}
        </p>
      </div>
    </div>
  );
}

export default async function BrangkasHomePage() {
  await enforceMemberGatePage("/brangkas");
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
  const podium = data.topMembers.slice(0, 3);
  const podiumRest = data.topMembers.slice(3);
  // Visual podium order on sm+: 2nd, 1st, 3rd. Mobile stays 1, 2, 3.
  const podiumOrder = ["order-1 sm:order-2", "order-2 sm:order-1", "order-3"];
  const podiumBar = ["h-20 sm:h-28", "h-12 sm:h-20", "h-8 sm:h-14"];

  return (
    <div className="public051 relative min-h-screen overflow-x-clip">
      <IntroEmblem />
      <CursorEmberCanvas />
      <PublicNav />

      {/* BAB 00 — HERO */}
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

      <main
        id="main-content"
        className="mx-auto max-w-7xl space-y-16 px-4 py-12 pb-24 sm:px-6 lg:pb-12"
      >
        {!data.dbConnected && (
          <div className="rounded-lg border border-[#E4B94D]/40 bg-[#E4B94D]/10 px-4 py-3 text-sm text-[#E4B94D]">
            Database belum terhubung. Atur{" "}
            <code className="font-mono">DATABASE_URL</code> and run{" "}
            <code className="font-mono">npm run db:push && npm run db:seed</code>{" "}
            untuk memuat data keluarga.
          </div>
        )}

        {/* MODE TUTUP BUKU — hanya tampil H-24 / H-6 / buku ditutup */}
        {data.periodEndAt && (
          <DeadlineModePanel
            periodEndAt={data.periodEndAt}
            periodLabel={data.periodLabel}
            belumSetor={data.belumSetor}
            completedCount={data.completedCount}
            activeMembersCount={data.activeMembersCount}
            compliancePct={data.compliancePct}
            previousRecap={data.previousRecap}
          />
        )}

        {/* BAB 01 — KEPATUHAN */}
        <section aria-labelledby="kepatuhan-heading">
          <ChapterHeading
            index="01"
            kicker="Periode Mingguan Aktif"
            title="Kepatuhan Keluarga"
            description={`${data.completedCount} dari ${data.activeMembersCount} member aktif sudah terverifikasi periode ini. Buku ditutup Kamis 23:59 WIB — yang belum setor masih punya waktu, tapi tidak banyak.`}
            headingId="kepatuhan-heading"
          />
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded border border-white/10 bg-[#111111] px-3 py-2 font-mono text-xs text-[#A8A5A0]">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#36B56B] opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#36B56B]" />
              </span>
              {data.periodLabel}
            </span>
            {data.periodEndAt && (
              <PeriodCountdown endAtIso={data.periodEndAt} compact />
            )}
          </div>

          <RevealOnScroll y={22} staggerChildren=".kpi-stat-card">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between text-[#A8A5A0]">
                  <span className="font-display text-xs uppercase tracking-widest">
                    Member Aktif
                  </span>
                  <Users className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F2F0EC] sm:text-3xl">
                  <AnimatedNumber value={data.activeMembersCount} />
                </p>
              </SpotlightCard>

              <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between text-[#A8A5A0]">
                  <span className="font-display text-xs uppercase tracking-widest">
                    Terverifikasi
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-[#36B56B]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#36B56B] sm:text-3xl">
                  <AnimatedNumber value={data.completedCount} />
                </p>
              </SpotlightCard>

              <SpotlightCard className="kpi-stat-card p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between text-[#A8A5A0]">
                  <span className="font-display text-xs uppercase tracking-widest">
                    Belum Setor
                  </span>
                  <Clock className="h-4 w-4 text-[#D94B4B]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#D94B4B] sm:text-3xl">
                  <AnimatedNumber value={data.pendingCount} />
                </p>
              </SpotlightCard>

              <SpotlightCard className="kpi-stat-card red-accent-border p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between text-[#A8A5A0]">
                  <span className="font-display text-xs uppercase tracking-widest">
                    Kepatuhan
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#E32935]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold tabular-nums text-[#F2F0EC] sm:text-3xl">
                  <AnimatedNumber value={data.compliancePct} suffix="%" />
                </p>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#222222]">
                  <div
                    className="h-full bg-gradient-to-r from-[#A71924] to-[#E32935] transition-all duration-700"
                    style={{ width: `${data.compliancePct}%` }}
                  />
                </div>
              </SpotlightCard>
            </div>
          </RevealOnScroll>

          <RevealOnScroll y={26} delayMs={60}>
            <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="rounded-lg bg-[#111111] p-5 metal-border sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-display text-xl uppercase tracking-wider">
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
                        className="space-y-2 rounded bg-[#191919] px-4 py-3 metal-border"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-display text-sm uppercase tracking-wider text-[#F2F0EC]">
                              {rule.label}
                            </p>
                            <p className="font-mono text-xs text-[#A8A5A0]">
                              {rule.min === rule.max
                                ? `$${rule.min.toLocaleString("id-ID")} IC`
                                : `${rule.min}–${rule.max} ${rule.unit}`}
                            </p>
                          </div>
                          <div className="shrink-0 text-right font-mono">
                            <span className="text-lg font-bold text-[#F2F0EC]">
                              {count}
                            </span>
                            <span className="block text-[10px] text-[#A8A5A0]">
                              {sharePct}% dari terverifikasi
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#222222]">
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

              <section className="pub-hero relative overflow-hidden rounded-lg p-5 metal-border sm:p-6">
                <Parallax
                  speed={0.12}
                  className="pointer-events-none absolute -right-8 -top-8 opacity-25"
                >
                  <OfficialLogo size="lg" withStage />
                </Parallax>
                <div className="relative z-10">
                  <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-[#FF6B73]">
                    Satu Keluarga. Satu Tanggung Jawab.
                  </p>
                  <p className="mt-3 font-mono text-6xl font-bold tabular-nums leading-none text-[#F2EFE9] sm:text-7xl">
                    <AnimatedNumber value={data.compliancePct} suffix="%" />
                  </p>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-[#B8B3AE]">
                    {data.pendingCount > 0
                      ? `Masih ${data.pendingCount} setoran berstatus pending periode ini. Setiap nama yang terverifikasi mengangkat seluruh keluarga — bukan cuma dirinya.`
                      : "Tidak ada setoran pending tercatat periode ini. Standar keluarga sedang dijaga penuh."}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Magnetic strength={0.18}>
                      <Link
                        href="/rules"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded bg-[#A71924] px-5 py-2.5 font-display text-xs tracking-[0.16em] text-[#F2F0EC] transition-colors hover:bg-[#E32935]"
                      >
                        ATURAN SETORAN
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </Magnetic>
                    <Magnetic strength={0.18}>
                      <Link
                        href="/contributions"
                        className="inline-flex min-h-[44px] items-center rounded border border-white/20 bg-[#191919] px-5 py-2.5 font-display text-xs tracking-[0.16em] text-[#F2F0EC] transition-colors hover:border-[#A71924]"
                      >
                        LIHAT SETORAN
                      </Link>
                    </Magnetic>
                  </div>
                </div>
              </section>
            </div>
          </RevealOnScroll>
        </section>

        {/* BAB 02 — PODIUM */}
        <section aria-labelledby="podium-heading">
          <ChapterHeading
            index="02"
            kicker="Standings 051"
            title="Podium Kontributor"
            description="XP tertinggi di keluarga saat ini. Konsistensi mingguan — bukan satu setoran besar — yang menaikkan nama ke podium."
            headingId="podium-heading"
          />
          {podium.length === 0 ? (
            <p className="rounded-lg bg-[#111111] py-10 text-center text-sm text-[#9E9A97] metal-border">
              Belum ada member aktif.
            </p>
          ) : (
            <RevealOnScroll y={26}>
              <div className="rounded-lg bg-[#111111] p-5 metal-border sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex items-center gap-2 font-display text-base uppercase tracking-wider text-[#F2EFE9]">
                    <Trophy className="h-5 w-5 text-[#E4B94D]" aria-hidden="true" />
                    Tiga Teratas
                  </span>
                  <Magnetic strength={0.18}>
                    <Link
                      href="/leaderboard"
                      className="font-mono text-xs text-[#E32935] hover:underline"
                    >
                      STANDINGS →
                    </Link>
                  </Magnetic>
                </div>
                <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4">
                  {podium.map((member, idx) => (
                    <li key={member.id} className={`min-w-0 ${podiumOrder[idx]}`}>
                      <Link
                        href={`/members/${member.id}`}
                        className={`block rounded-t-lg border px-3 pb-0 pt-4 text-center transition-colors sm:px-4 ${
                          idx === 0
                            ? "border-[#E32935]/60 bg-[#2B0D10]"
                            : "border-[#2E2C2B] bg-[#191919] hover:border-[#A71924]/60"
                        }`}
                      >
                        <span
                          className={`font-display font-bold leading-none ${
                            idx === 0
                              ? "text-5xl text-[#E32935] sm:text-6xl"
                              : "text-4xl text-[#9E9A97] sm:text-5xl"
                          }`}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span className="mt-2 block truncate text-sm font-semibold text-[#F2EFE9] sm:text-base">
                          {member.rpNickname}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-[#B8B3AE]">
                          {rankDisplayLabel(member.currentRank?.name)} • Streak{" "}
                          {member.weeklyStreak} mgg
                        </span>
                        <span className="mt-1 block font-mono text-sm font-bold tabular-nums text-[#F2EFE9] sm:text-base">
                          {member.totalXp.toLocaleString("id-ID")} XP
                        </span>
                        <span
                          aria-hidden="true"
                          className={`mt-4 block rounded-t bg-gradient-to-t from-[#410005] to-[#A71924] ${podiumBar[idx]}`}
                        />
                      </Link>
                    </li>
                  ))}
                </ol>
                {podiumRest.length > 0 && (
                  <ol className="mt-4 space-y-2.5">
                    {podiumRest.map((member, idx) => (
                      <li key={member.id}>
                        <Link
                          href={`/members/${member.id}`}
                          className="flex items-center justify-between gap-3 rounded bg-[#191919] px-4 py-3 metal-border transition-colors hover:border-[#A71924]/60"
                        >
                          <span className="flex min-w-0 items-center gap-3">
                            <span className="font-display text-2xl font-bold leading-none text-[#9E9A97]">
                              {String(idx + 4).padStart(2, "0")}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-[#F2F0EC]">
                                {member.rpNickname}
                              </span>
                              <span className="block font-mono text-[11px] text-[#B8B3AE]">
                                {rankDisplayLabel(member.currentRank?.name)} •
                                Streak: {member.weeklyStreak} mgg
                              </span>
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[#F2F0EC]">
                            {member.totalXp.toLocaleString("id-ID")} XP
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </RevealOnScroll>
          )}
        </section>

        {/* BAB 03 — ROSTER (emblem terpaku / pinned saat scroll) */}
        <section aria-labelledby="roster-heading">
          <ChapterHeading
            index="03"
            kicker="Roster 051"
            title="Struktur Keluarga"
            description={`${data.activeMembersCount} personel aktif, rekor streak ${data.streakRecord} minggu. Setiap rank adalah tanggung jawab — dari Prospek sampai ${rankDisplayLabel("Ketua")}.`}
            headingId="roster-heading"
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
            <RevealOnScroll y={24}>
              <div className="rounded-lg bg-[#111111] p-5 metal-border sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <span className="font-display text-base uppercase tracking-wider text-[#F2EFE9]">
                    Distribusi Rank ({data.activeMembersCount} Aktif)
                  </span>
                  <Magnetic strength={0.18}>
                    <Link
                      href="/members"
                      className="shrink-0 font-mono text-[11px] text-[#E32935] hover:underline"
                    >
                      LIHAT SEMUA →
                    </Link>
                  </Magnetic>
                </div>
                {data.ranksWithCount.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#9E9A97]">
                    Struktur rank belum tercatat.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {data.ranksWithCount.map((rank) => {
                      const pct =
                        data.activeMembersCount > 0
                          ? Math.round(
                              (rank.count / data.activeMembersCount) * 100
                            )
                          : 0;
                      return (
                        <div
                          key={rank.id}
                          className="rounded bg-[#191919] px-3 py-3 metal-border"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-mono text-[11px] text-[#A8A5A0]">
                              {rankDisplayLabel(rank.name)}
                            </span>
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: rank.badgeColor }}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#F2F0EC]">
                            {rank.count}{" "}
                            <span className="text-[10px] font-normal text-[#A8A5A0]">
                              ({pct}%)
                            </span>
                          </p>
                          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#222222]">
                            <div
                              className="h-full bg-[#A71924]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <p className="mt-4 text-sm leading-relaxed text-[#B8B3AE]">
                  Nama di roster bukan sekadar daftar — itu janji setoran
                  mingguan yang bisa dilihat publik, minggu demi minggu.
                </p>
              </div>
            </RevealOnScroll>

            {/* Pinned emblem rail: stays in view while roster scrolls */}
            <div className="relative hidden lg:block" aria-hidden="true">
              <div className="sticky top-28 flex flex-col items-center gap-3">
                <OfficialLogo size="lg" withStage />
                <p className="text-center font-mono text-[10px] uppercase tracking-[0.3em] text-[#9E9A97]">
                  One Family
                  <br />
                  One Identity
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* BAB 04 — WAR MODE / INVENTORY */}
        <section aria-labelledby="war-mode-heading">
          <ChapterHeading
            index="04"
            kicker="Inventory Brangkas"
            title="War Mode"
            description="Stok publik terbuka untuk dilihat. Stok sensitif terkunci — keberadaannya diakui, jumlahnya tidak pernah ditampilkan ke publik."
            headingId="war-mode-heading"
          />
          <RevealOnScroll y={26}>
            <div className="rounded-lg bg-[#111111] p-5 metal-border sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2 font-display text-base uppercase tracking-wider text-[#F2EFE9]">
                  <Package className="h-5 w-5 text-[#A71924]" aria-hidden="true" />
                  Stok Publik
                </span>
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
                <p className="py-6 text-center text-sm text-[#9E9A97]">
                  Belum ada stok publik tercatat.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                  {data.inventoryItems.map((item) => {
                    const barPct = Math.max(
                      4,
                      Math.round((item.currentQuantity / maxStock) * 100)
                    );
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-2 rounded bg-[#191919] p-3.5 metal-border"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] uppercase tracking-wider text-[#A8A5A0]">
                            {item.category.replace("_", " ")}
                          </p>
                          <p className="mt-0.5 truncate font-display text-base tracking-wide text-[#F2F0EC]">
                            {item.name}
                          </p>
                          <p className="mt-1 font-mono text-xl font-bold tabular-nums text-[#F2F0EC]">
                            {item.currentQuantity.toLocaleString("id-ID")}{" "}
                            <span className="text-xs font-normal text-[#A8A5A0]">
                              {item.unit}
                            </span>
                          </p>
                        </div>
                        <div className="h-1 w-full overflow-hidden rounded-full bg-[#222222]">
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
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {data.lockedItems.map((item) => (
                    <LockedStockCard
                      key={item.id}
                      name={item.name}
                      category={item.category}
                    />
                  ))}
                </div>
              )}
              <p className="mt-4 flex items-start gap-2 text-sm text-[#B8B3AE]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#E32935]" aria-hidden="true" />
                Ammo dan kevlar selalu terkunci di permukaan publik, apa pun
                pengaturan visibilitasnya. Angka pastinya hanya untuk
                bendahara dan owner.
              </p>
            </div>
          </RevealOnScroll>
        </section>

        {/* BAB 05 — LIVE + PENGUMUMAN */}
        <section aria-labelledby="live-heading">
          <ChapterHeading
            index="05"
            kicker="Denyut Keluarga"
            title="Aktivitas Langsung"
            description="Setoran yang baru terverifikasi, pengumuman terbit, dan pergerakan stok publik — mengalir apa adanya, tanpa bukti setoran dan tanpa stok sensitif."
            headingId="live-heading"
          />
          <RevealOnScroll y={26}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <LiveActivityFeed limit={12} />
              <Parallax speed={0.06}>
                <section className="rounded-lg bg-[#111111] p-5 metal-border sm:p-6">
                  <div className="mb-4 flex items-center gap-2">
                    <Megaphone className="h-5 w-5 text-[#E32935]" aria-hidden="true" />
                    <h3 className="font-display text-xl uppercase tracking-wider">
                      Pengumuman Publik
                    </h3>
                  </div>
                  {data.announcements.length === 0 ? (
                    <p className="py-6 text-center text-sm text-[#9E9A97]">
                      Belum ada pengumuman terbit.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {data.announcements.map((announcement) => (
                        <article
                          key={announcement.id}
                          className="rounded border-l-2 border-[#A71924] bg-[#191919] p-4"
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#E32935]">
                              {announcement.category.replace("_", " ")}
                            </span>
                            {announcement.publishedAt && (
                              <span className="font-mono text-[10px] text-[#9E9A97]">
                                {new Date(
                                  announcement.publishedAt
                                ).toLocaleDateString("id-ID")}
                              </span>
                            )}
                          </div>
                          <h4 className="mb-1 font-display text-base tracking-wide text-[#F2F0EC]">
                            {announcement.title}
                          </h4>
                          <p className="break-words text-sm leading-relaxed text-[#B8B3AE]">
                            {announcement.content}
                          </p>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </Parallax>
            </div>
          </RevealOnScroll>
        </section>

        {/* BAB 06 — REKRUTMEN CTA */}
        <RevealOnScroll y={28}>
          <section
            aria-labelledby="rekrutmen-heading"
            className="pub-hero pub-diagonal relative overflow-hidden rounded-lg border border-[#A71924]/50 p-6 sm:p-10"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 top-1/2 hidden -translate-y-1/2 opacity-30 sm:block"
            >
              <Parallax speed={0.14}>
                <OfficialLogo size="hero" withStage />
              </Parallax>
            </div>
            <div className="relative z-10 max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.3em] text-[#FF6B73]">
                06 — Jalur Masuk
              </p>
              <TextReveal
                as="h2"
                className="mt-2 font-display text-4xl uppercase leading-none tracking-wider text-[#F2EFE9] sm:text-5xl"
              >
                <span id="rekrutmen-heading">
                  Mau Masuk <span className="pub-outline-text">Roster?</span>
                </span>
              </TextReveal>
              <p className="mt-4 text-sm leading-relaxed text-[#B8B3AE] sm:text-base">
                {data.activeMembersCount} personel aktif menjaga kepatuhan{" "}
                {data.compliancePct}% periode ini. Di keluarga ini, nama
                dibangun dari setoran mingguan yang konsisten — pelajari
                aturannya, lihat siapa yang sudah berdiri di roster, lalu
                buktikan kamu bisa menjaga standar yang sama.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Magnetic strength={0.2}>
                  <Link
                    href="/portofolio"
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded bg-[#A71924] px-6 py-3 font-display text-sm tracking-[0.16em] text-[#F2F0EC] shadow-lg shadow-[#A71924]/25 transition-colors hover:bg-[#E32935] sm:w-auto"
                  >
                    AJUKAN LAMARAN
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Magnetic>
                <Magnetic strength={0.2}>
                  <Link
                    href="/members"
                    className="inline-flex min-h-[48px] w-full items-center justify-center rounded border border-white/20 bg-[#191919] px-6 py-3 font-display text-sm tracking-[0.16em] text-[#F2F0EC] transition-colors hover:border-[#A71924] sm:w-auto"
                  >
                    LIHAT ROSTER
                  </Link>
                </Magnetic>
              </div>
            </div>
          </section>
        </RevealOnScroll>
      </main>

      <footer className="mt-12 border-t border-white/10 bg-[#080808] py-8 pb-24 lg:pb-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 font-mono text-xs text-[#A8A5A0] sm:flex-row sm:px-6">
          <span>BRANGKAS 051 — SEX MONEY MURDER</span>
          <span>TIMEZONE: ASIA/JAKARTA (WIB)</span>
        </div>
      </footer>
    </div>
  );
}
