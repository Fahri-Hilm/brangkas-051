import React from "react";
import Link from "next/link";
import { Users, CheckCircle2, Clock, AlertCircle, DollarSign } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { OFFICIAL_CONTRIBUTION_RULES, formatCurrencyIc } from "@/lib/rules";
import {
  WEEKLY_CASH_TARGET_SETTING_KEY,
  cashTargetProgress,
  classifyReminderWindow,
  computeWeeklyRecap,
} from "@/lib/treasurer-ops";
import { OfficialLogo } from "@/components/OfficialLogo";
import { EmberCanvas } from "@/components/EmberCanvas";
import { SpotlightCard } from "@/components/SpotlightCard";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { PeriodCountdown } from "@/components/PeriodCountdown";
import { Magnetic, RevealOnScroll, TextReveal } from "@/components/SceneMotion";
import { DeadlineModePanel } from "@/components/DeadlineModePanel";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await getSession();
  const period = await ensureCurrentPeriod();

  const [
    activeMembers,
    contributions,
    items,
    financialTxs,
    recentAudits,
    treasurerSettings,
    previousPeriod,
  ] = await Promise.all([
    prisma.member.count({ where: { status: "ACTIVE" } }),
    prisma.contribution.findMany({
      where: { periodId: period.id },
      select: {
        status: true,
        method: true,
        quantity: true,
        member: { select: { rpNickname: true, weeklyStreak: true } },
      },
      orderBy: { member: { rpNickname: "asc" } },
    }),
    prisma.inventoryItem.findMany({ orderBy: { category: "asc" } }),
    prisma.financialTransaction.findMany({
      where: { verificationStatus: "VERIFIED" },
      select: { txType: true, amount: true },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.systemSetting.findMany({
      where: {
        key: { in: [WEEKLY_CASH_TARGET_SETTING_KEY] },
      },
      select: { key: true, value: true },
    }),
    prisma.contributionPeriod.findFirst({
      where: {
        id: { not: period.id },
        OR: [{ endAt: { lt: period.startAt } }, { isClosed: true }],
      },
      orderBy: { endAt: "desc" },
      select: {
        label: true,
        contributions: {
          select: {
            status: true,
            method: true,
            quantity: true,
            member: { select: { rpNickname: true, weeklyStreak: true } },
          },
        },
      },
    }),
  ]);

  const [latestScan, pendingScanCount] = await Promise.all([
    prisma.vaultScan
      .findFirst({
        orderBy: { createdAt: "desc" },
        select: { scannerName: true, status: true, createdAt: true, summary: true },
      })
      .catch(() => null),
    prisma.vaultScan.count({ where: { status: "PENDING" } }).catch(() => 0),
  ]);
  const dirtyMoney = items.find((i) => i.name.toLowerCase() === "dirty money");
  const creditAgg = await prisma.memberCredit.aggregate({ _sum: { balance: true } }).catch(() => ({ _sum: { balance: 0 } }));
  const totalCredit = creditAgg._sum.balance ?? 0;
  const belumSetor = contributions.filter((c) => c.status === "PENDING");
  const antreanReview = contributions.filter((c) => c.status === "REVIEW");

  const settingByKey = Object.fromEntries(
    treasurerSettings.map((s) => [s.key, s.value])
  );
  const verifiedCashIc = contributions
    .filter(
      (c) =>
        c.method === "UANG_IC" &&
        (c.status === "COMPLETE" || c.status === "LATE")
    )
    .reduce((acc, c) => acc + c.quantity, 0);
  const cashTarget = cashTargetProgress(
    settingByKey[WEEKLY_CASH_TARGET_SETTING_KEY],
    verifiedCashIc
  );

  const reminderWindow = classifyReminderWindow(period.endAt, new Date());
  const deadlineText = `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(period.endAt)} WIB`;
  const pendingNames = contributions
    .filter((c) => c.status === "PENDING")
    .map((c) => c.member.rpNickname);
  const reviewNames = contributions
    .filter((c) => c.status === "REVIEW")
    .map((c) => c.member.rpNickname);
  const previousRecap = previousPeriod
    ? computeWeeklyRecap(
        previousPeriod.contributions.map((c) => ({
          status: c.status,
          method: c.method,
          quantity: c.quantity,
          memberName: c.member.rpNickname,
          weeklyStreak: c.member.weeklyStreak,
        }))
      )
    : null;

  const completed = contributions.filter(
    (c) => c.status === "COMPLETE" || c.status === "LATE"
  ).length;
  const review = contributions.filter((c) => c.status === "REVIEW").length;
  const pending = contributions.filter((c) => c.status === "PENDING").length;

  const icBalance = financialTxs.reduce((acc, t) => {
    if (t.txType === "INCOMING") return acc + t.amount;
    if (t.txType === "OUTGOING") return acc - t.amount;
    return acc + t.amount;
  }, 0);
  const compliancePct =
    contributions.length > 0
      ? Math.round((completed / contributions.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <DeadlineModePanel
        variant="dashboard"
        periodEndAt={period.endAt.toISOString()}
        periodLabel={period.label}
        belumSetor={contributions
          .filter((c) => c.status === "PENDING" || c.status === "REVIEW")
          .map((c) => ({ name: c.member.rpNickname, status: c.status }))}
        completedCount={completed}
        activeMembersCount={contributions.length}
        compliancePct={compliancePct}
        previousRecap={
          previousPeriod && previousRecap
            ? { label: previousPeriod.label, recap: previousRecap }
            : null
        }
      />
      {/* Immersive hero: official emblem stage + ember field */}
      <section className="dash-hero relative overflow-hidden rounded-lg border border-[#A71924]/60 px-5 py-6 sm:px-7">
        <EmberCanvas />
        <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <OfficialLogo size="lg" withStage className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">
              SELAMAT DATANG, {session?.displayName}
            </p>
            <TextReveal
              as="h1"
              className="font-display text-3xl tracking-wider uppercase"
            >
              Command Overview
            </TextReveal>
            <p className="font-mono text-xs text-[#9E9A97] mt-1">
              {period.label} • Compliance{" "}
              <span className="text-[#22C55E] font-bold">
                <AnimatedNumber value={compliancePct} suffix="%" />
              </span>{" "}
              ({completed}/{contributions.length} terverifikasi)
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
              <PeriodCountdown endAtIso={period.endAt.toISOString()} />
              <Magnetic>
                <Link
                  href="/dashboard/contributions"
                  className="inline-flex items-center justify-center rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-[0.14em] uppercase hover:bg-[#E32935] shadow-[0_10px_28px_rgba(167,25,36,0.45)] transition-colors"
                >
                  Kelola Setoran
                </Link>
              </Magnetic>
            </div>
          </div>
        </div>
      </section>


      {/* Clean summary: Kas Bersih / Kas Kotor / Saldo Kredit */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { label: "Kas Bersih", value: `$${icBalance.toLocaleString("en-US")}` },
          { label: "Kas Kotor", value: dirtyMoney ? `$${dirtyMoney.currentQuantity.toLocaleString("en-US")}` : "$0" },
          { label: "Saldo Kredit Member", value: totalCredit.toLocaleString("id-ID") },
        ].map((c) => (
          <div key={c.label} className="rounded-lg bg-[#141414] border border-[#2E2C2B] border-t-2 border-t-[#A71924] p-5">
            <p className="font-display text-xs tracking-[0.18em] uppercase text-[#9E9A97]">{c.label}</p>
            <p className="font-mono text-3xl font-bold mt-2">{c.value}</p>
          </div>
        ))}
      </section>

      {/* Siapa Belum Setor + Antrean Approve */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="lg:col-span-2 rounded-lg bg-[#141414] border border-[#2E2C2B] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl tracking-wide uppercase">Siapa Belum Setor</h2>
            <div className="flex gap-1.5 font-mono text-[11px]">
              <span className="rounded-full border border-[#A71924] px-2.5 py-1 text-[#FF6B73]">Semua {belumSetor.length}</span>
              <span className="rounded-full border border-[#2E2C2B] px-2.5 py-1 text-[#9E9A97]">Material 200</span>
              <span className="rounded-full border border-[#2E2C2B] px-2.5 py-1 text-[#9E9A97]">Marjun 100</span>
              <span className="rounded-full border border-[#2E2C2B] px-2.5 py-1 text-[#9E9A97]">Uang 25.000</span>
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {belumSetor.length === 0 ? (
              <p className="text-sm text-[#22C55E] font-mono">Semua member sudah setor minggu ini. Solid.</p>
            ) : belumSetor.slice(0, 12).map((c) => {
              const rule = OFFICIAL_CONTRIBUTION_RULES[c.method];
              const pct = Math.min(100, Math.round((c.quantity / rule.min) * 100));
              return (
                <div key={c.member.rpNickname + c.method}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-semibold truncate">{c.member.rpNickname}</span>
                    <span className="font-mono text-xs text-[#9E9A97]">{rule.label} {c.quantity}/{rule.min}</span>
                  </div>
                  <div className="mt-1 h-2 rounded bg-[#191919] overflow-hidden"><div className="h-full bg-[#E32935]" style={{ width: `${pct}%` }} /></div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-lg bg-[#141414] border border-[#A71924]/60 p-5">
          <h2 className="font-display text-xl tracking-wide uppercase">Antrean Approve</h2>
          <p className="font-mono text-xs text-[#9E9A97] mt-1">Setoran masuk MoonLoader / manual menunggu verifikasi.</p>
          <div className="mt-4 space-y-3">
            {antreanReview.length === 0 ? (
              <p className="text-sm text-[#9E9A97] font-mono">Antrean kosong.</p>
            ) : antreanReview.slice(0, 8).map((c) => (
              <div key={c.member.rpNickname + c.method} className="rounded bg-[#191919] p-3">
                <p className="font-semibold text-sm truncate">{c.member.rpNickname}</p>
                <p className="font-mono text-xs text-[#9E9A97]">{OFFICIAL_CONTRIBUTION_RULES[c.method].label} {c.quantity.toLocaleString("id-ID")}</p>
                <Link href="/dashboard/contributions#antrean-review" className="mt-2 flex gap-2">
                  <span className="flex-1 text-center rounded bg-[#A71924] px-3 py-2 font-display text-xs tracking-widest">APPROVE</span>
                  <span className="flex-1 text-center rounded border border-[#2E2C2B] px-3 py-2 font-display text-xs tracking-widest text-[#9E9A97]">TOLAK</span>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Stats */}
      <RevealOnScroll
        staggerChildren=".dash-stat-card"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
      >
        <SpotlightCard className="dash-stat-card p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#9E9A97]">
            <span>Member Aktif</span>
            <Users className="h-4 w-4 text-[#FF6B73]" />
          </div>
          <p className="font-mono text-2xl font-bold mt-2">
            <AnimatedNumber value={activeMembers} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="dash-stat-card p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#9E9A97]">
            <span>Selesai</span>
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#22C55E] mt-2">
            <AnimatedNumber value={completed} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="dash-stat-card p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#9E9A97]">
            <span>Perlu Review</span>
            <AlertCircle className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#F59E0B] mt-2">
            <AnimatedNumber value={review} />
          </p>
        </SpotlightCard>

        <SpotlightCard className="dash-stat-card red-accent-border p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#9E9A97]">
            <span>Kas Uang IC</span>
            <DollarSign className="h-4 w-4 text-[#E32935]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold mt-2 truncate">
            $<AnimatedNumber value={icBalance} /> IC
          </p>
        </SpotlightCard>
      </RevealOnScroll>

      {/* Pending / Review Banner */}
      <div className="rounded-lg bg-[#141414] metal-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-[#F59E0B] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg tracking-wide uppercase">
              Antrean Setoran Mingguan
            </h2>
            <p className="text-xs text-[#9E9A97] mt-0.5">
              {review} menunggu verifikasi • {pending} belum setor minggu ini.
            </p>
          </div>
        </div>
        <Magnetic className="shrink-0">
          <Link
            href="/dashboard/contributions"
            className="inline-flex items-center justify-center rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-[0.14em] uppercase hover:bg-[#E32935] shadow-[0_10px_28px_rgba(167,25,36,0.4)] transition-colors"
          >
            Kelola Setoran
          </Link>
        </Magnetic>
      </div>

      {/* Treasurer reminder: who still owes this week (in-app only) */}
      {(pendingNames.length > 0 || reviewNames.length > 0) && (
        <div
          className={`rounded-lg p-5 ${
            reminderWindow
              ? "bg-[#410005] border border-[#A71924]/70"
              : "bg-[#141414] metal-border"
          }`}
        >
          <div className="flex items-start gap-3">
            <Clock
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                reminderWindow ? "text-[#E32935]" : "text-[#F59E0B]"
              }`}
            />
            <div>
              <h2 className="font-display text-lg tracking-wide uppercase">
                Pengingat Setoran
              </h2>
              <p className="text-xs text-[#9E9A97] mt-0.5">
                {reminderWindow === "OVERDUE"
                  ? `Deadline ${deadlineText} sudah lewat.`
                  : reminderWindow === "H6"
                    ? `Kurang dari 6 jam lagi — deadline ${deadlineText}.`
                    : reminderWindow === "H24"
                      ? `Kurang dari 24 jam lagi — deadline ${deadlineText}.`
                      : `Deadline ${deadlineText}.`}
              </p>
              {pendingNames.length > 0 && (
                <p className="font-mono text-xs text-[#D6D3D1] mt-2">
                  Belum setor ({pendingNames.length}):{" "}
                  {pendingNames.join(", ")}
                </p>
              )}
              {reviewNames.length > 0 && (
                <p className="font-mono text-xs text-[#F59E0B] mt-1">
                  Menunggu verifikasi ({reviewNames.length}):{" "}
                  {reviewNames.join(", ")}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Weekly cash target (only when Owner set a target) */}
      {cashTarget && (
        <div className="rounded-lg bg-[#141414] metal-border p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-wide uppercase">
              Target Kas Mingguan
            </h2>
            <p className="font-mono text-xs text-[#9E9A97]">
              {formatCurrencyIc(cashTarget.collected)} /{" "}
              {formatCurrencyIc(cashTarget.target)} • {cashTarget.percent}%
              {cashTarget.remaining > 0 &&
                ` • sisa ${formatCurrencyIc(cashTarget.remaining)}`}
            </p>
          </div>
          <div
            className="mt-3 h-2.5 rounded bg-[#191919] border border-[#2E2C2B] overflow-hidden"
            role="progressbar"
            aria-valuenow={cashTarget.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="dash-progress-fill h-full bg-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.55)]"
              style={{ width: `${cashTarget.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* MoonLoader scan widget + dirty money (internal only) */}
      <div className="rounded-lg bg-[#141414] red-accent-border p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg tracking-wide uppercase">Scan Brangkas MoonLoader</h2>
          <Link href="/dashboard/scan" className="font-mono text-xs font-bold text-[#FF6B73] hover:text-white">
            BUKA REVIEW SCAN{pendingScanCount > 0 ? ` (${pendingScanCount} PENDING)` : ""}
          </Link>
        </div>
        <p className="font-mono text-xs text-[#D6D3D1] mt-2">
          {latestScan
            ? `Scan terakhir oleh ${latestScan.scannerName} • ${latestScan.status} • ${latestScan.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}`
            : "Belum ada scan. Buka Money Vault/Logs di game lalu /scan051kirim — fokus kas duit."}
        </p>
        <p className="font-mono text-xs text-[#9E9A97] mt-1">
          Kas bersih: ${icBalance.toLocaleString("en-US")} • Dirty Money (terpisah):{" "}
          {dirtyMoney ? `$${dirtyMoney.currentQuantity.toLocaleString("en-US")}` : "—"}
        </p>
      </div>


      {/* Previous period recap (in-app only) */}
      {previousPeriod && previousRecap && (
        <div className="rounded-lg bg-[#141414] metal-border p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-wide uppercase">
              Rekap Periode Sebelumnya
            </h2>
            <span className="font-mono text-xs text-[#9E9A97]">
              {previousPeriod.label}
            </span>
          </div>
          <p className="font-mono text-xs text-[#D6D3D1] mt-2">
            Compliance {previousRecap.compliancePercent}% (
            {previousRecap.verified}/{previousRecap.obligated} terverifikasi)
            {" • "}
            {OFFICIAL_CONTRIBUTION_RULES.DAUN_KANABIS.label}{" "}
            {previousRecap.totalsByMethod.DAUN_KANABIS.toLocaleString("id-ID")}
            {" • "}
            {OFFICIAL_CONTRIBUTION_RULES.MATERIAL.label}{" "}
            {previousRecap.totalsByMethod.MATERIAL.toLocaleString("id-ID")}
            {" • "}
            {OFFICIAL_CONTRIBUTION_RULES.UANG_IC.label}{" "}
            {formatCurrencyIc(previousRecap.totalsByMethod.UANG_IC)}
          </p>
          <p className="font-mono text-xs text-[#9E9A97] mt-1">
            Belum setor {previousRecap.pendingCount} • menunggu verifikasi{" "}
            {previousRecap.reviewCount}
          </p>
          {previousRecap.topStreaks.length > 0 && (
            <p className="font-mono text-xs text-[#9E9A97] mt-1">
              Top streak:{" "}
              {previousRecap.topStreaks
                .map((t) => `${t.name} (${t.streak} minggu)`)
                .join(", ")}
            </p>
          )}
        </div>
      )}

      {/* Recent Activity */}
      <div>
        <div className="rounded-lg bg-[#141414] metal-border p-5">
          <h2 className="font-display text-lg tracking-wider uppercase mb-4">
            Aktivitas Sistem Terbaru
          </h2>
          <RevealOnScroll staggerChildren=".dash-activity-row" className="space-y-2">
            {recentAudits.length === 0 ? (
              <p className="text-xs text-[#9E9A97]">Belum ada aktivitas tercatat.</p>
            ) : (
              recentAudits.map((log) => (
                <div
                  key={log.id}
                  className="dash-activity-row flex items-center justify-between gap-2 rounded bg-[#191919] px-3.5 py-2.5 text-xs font-mono"
                >
                  <div className="min-w-0 truncate">
                    <span className="text-[#FF6B73]">{log.action}</span>{" "}
                    <span className="text-[#9E9A97]">by {log.actorName}</span>
                  </div>
                  <span className="text-[#9E9A97] shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </RevealOnScroll>
        </div>
      </div>
    </div>
  );
}
