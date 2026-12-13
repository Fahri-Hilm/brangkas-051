import React from "react";
import Link from "next/link";
import { Users, CheckCircle2, Clock, AlertCircle, DollarSign } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { OFFICIAL_CONTRIBUTION_RULES, formatCurrencyIc } from "@/lib/rules";
import {
  LOW_STOCK_SETTING_KEY,
  WEEKLY_CASH_TARGET_SETTING_KEY,
  cashTargetProgress,
  classifyReminderWindow,
  computeWeeklyRecap,
  findLowStockItems,
} from "@/lib/treasurer-ops";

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
        key: { in: [LOW_STOCK_SETTING_KEY, WEEKLY_CASH_TARGET_SETTING_KEY] },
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

  const settingByKey = Object.fromEntries(
    treasurerSettings.map((s) => [s.key, s.value])
  );
  const lowStockItems = findLowStockItems(
    items,
    settingByKey[LOW_STOCK_SETTING_KEY]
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
            WELCOME BACK, {session?.displayName}
          </p>
          <h1 className="font-display text-3xl tracking-wider uppercase">
            Command Overview
          </h1>
        </div>
        <span className="font-mono text-xs text-[#999999] bg-[#111111] border border-white/10 rounded px-3 py-1.5">
          {period.label}
        </span>
      </div>

      {/* Key Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#999999]">
            <span>Active Members</span>
            <Users className="h-4 w-4 text-[#A71924]" />
          </div>
          <p className="font-mono text-2xl font-bold mt-2">{activeMembers}</p>
        </div>

        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#999999]">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-[#36B56B]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#36B56B] mt-2">
            {completed}
          </p>
        </div>

        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#999999]">
            <span>Needs Review</span>
            <AlertCircle className="h-4 w-4 text-[#E4B94D]" />
          </div>
          <p className="font-mono text-2xl font-bold text-[#E4B94D] mt-2">
            {review}
          </p>
        </div>

        <div className="rounded-lg bg-[#191919] red-accent-border p-4">
          <div className="flex justify-between text-xs font-display tracking-wider uppercase text-[#999999]">
            <span>Kas Uang IC</span>
            <DollarSign className="h-4 w-4 text-[#E32935]" />
          </div>
          <p className="font-mono text-xl sm:text-2xl font-bold mt-2 truncate">
            {formatCurrencyIc(icBalance)}
          </p>
        </div>
      </div>

      {/* Pending / Review Banner */}
      <div className="rounded-lg bg-[#111111] metal-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-[#E4B94D] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg tracking-wide uppercase">
              Weekly Contribution Queue
            </h2>
            <p className="text-xs text-[#999999] mt-0.5">
              {review} awaiting verification • {pending} still pending this week.
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/contributions"
          className="inline-flex items-center justify-center rounded bg-[#A71924] px-4 py-2.5 min-h-[44px] font-display text-xs tracking-[0.14em] uppercase hover:bg-[#E32935] transition-colors shrink-0"
        >
          Manage Contributions
        </Link>
      </div>

      {/* Treasurer reminder: who still owes this week (in-app only) */}
      {(pendingNames.length > 0 || reviewNames.length > 0) && (
        <div
          className={`rounded-lg p-5 ${
            reminderWindow
              ? "bg-[#1A0E0E] border border-[#A71924]/70"
              : "bg-[#111111] metal-border"
          }`}
        >
          <div className="flex items-start gap-3">
            <Clock
              className={`h-5 w-5 shrink-0 mt-0.5 ${
                reminderWindow ? "text-[#E32935]" : "text-[#E4B94D]"
              }`}
            />
            <div>
              <h2 className="font-display text-lg tracking-wide uppercase">
                Pengingat Setoran
              </h2>
              <p className="text-xs text-[#999999] mt-0.5">
                {reminderWindow === "OVERDUE"
                  ? `Deadline ${deadlineText} sudah lewat.`
                  : reminderWindow === "H6"
                    ? `Kurang dari 6 jam lagi — deadline ${deadlineText}.`
                    : reminderWindow === "H24"
                      ? `Kurang dari 24 jam lagi — deadline ${deadlineText}.`
                      : `Deadline ${deadlineText}.`}
              </p>
              {pendingNames.length > 0 && (
                <p className="font-mono text-xs text-[#CCCCCC] mt-2">
                  Belum setor ({pendingNames.length}):{" "}
                  {pendingNames.join(", ")}
                </p>
              )}
              {reviewNames.length > 0 && (
                <p className="font-mono text-xs text-[#E4B94D] mt-1">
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
        <div className="rounded-lg bg-[#111111] metal-border p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-wide uppercase">
              Target Kas Mingguan
            </h2>
            <p className="font-mono text-xs text-[#999999]">
              {formatCurrencyIc(cashTarget.collected)} /{" "}
              {formatCurrencyIc(cashTarget.target)} • {cashTarget.percent}%
              {cashTarget.remaining > 0 &&
                ` • sisa ${formatCurrencyIc(cashTarget.remaining)}`}
            </p>
          </div>
          <div
            className="mt-3 h-2.5 rounded bg-[#191919] border border-white/10 overflow-hidden"
            role="progressbar"
            aria-valuenow={cashTarget.percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-[#36B56B]"
              style={{ width: `${cashTarget.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* Low-stock alert (only when items are at/below threshold) */}
      {lowStockItems.length > 0 && (
        <div className="rounded-lg bg-[#111111] border border-[#E4B94D]/50 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-[#E4B94D] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg tracking-wide uppercase">
                Stok Menipis
              </h2>
              <ul className="mt-1 space-y-0.5">
                {lowStockItems.map((item) => (
                  <li
                    key={item.name}
                    className="font-mono text-xs text-[#999999]"
                  >
                    {item.name}: sisa{" "}
                    {item.currentQuantity.toLocaleString("id-ID")} {item.unit}{" "}
                    (ambang {item.threshold.toLocaleString("id-ID")})
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Previous period recap (in-app only) */}
      {previousPeriod && previousRecap && (
        <div className="rounded-lg bg-[#111111] metal-border p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h2 className="font-display text-lg tracking-wide uppercase">
              Rekap Periode Sebelumnya
            </h2>
            <span className="font-mono text-xs text-[#999999]">
              {previousPeriod.label}
            </span>
          </div>
          <p className="font-mono text-xs text-[#CCCCCC] mt-2">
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
          <p className="font-mono text-xs text-[#999999] mt-1">
            Belum setor {previousRecap.pendingCount} • menunggu verifikasi{" "}
            {previousRecap.reviewCount}
          </p>
          {previousRecap.topStreaks.length > 0 && (
            <p className="font-mono text-xs text-[#999999] mt-1">
              Top streak:{" "}
              {previousRecap.topStreaks
                .map((t) => `${t.name} (${t.streak} minggu)`)
                .join(", ")}
            </p>
          )}
        </div>
      )}

      {/* Inventory + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg bg-[#111111] metal-border p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg tracking-wider uppercase">
              Inventory Snapshot
            </h2>
            <Link
              href="/dashboard/inventory"
              className="font-mono text-xs text-[#E32935] hover:underline"
            >
              MANAGE →
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {items.map((i) => (
              <div key={i.id} className="rounded bg-[#191919] p-3 metal-border">
                <p className="font-mono text-[10px] text-[#999999] uppercase">
                  {i.name}
                </p>
                <p className="font-mono text-xl font-bold mt-1">
                  {i.currentQuantity.toLocaleString("id-ID")}{" "}
                  <span className="text-xs font-normal text-[#999999]">
                    {i.unit}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg bg-[#111111] metal-border p-5">
          <h2 className="font-display text-lg tracking-wider uppercase mb-4">
            Recent System Activity
          </h2>
          <div className="space-y-2">
            {recentAudits.length === 0 ? (
              <p className="text-xs text-[#666666]">No activity logged yet.</p>
            ) : (
              recentAudits.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-2 rounded bg-[#191919] px-3.5 py-2.5 text-xs font-mono"
                >
                  <div className="min-w-0 truncate">
                    <span className="text-[#E32935]">{log.action}</span>{" "}
                    <span className="text-[#999999]">by {log.actorName}</span>
                  </div>
                  <span className="text-[#666666] shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
