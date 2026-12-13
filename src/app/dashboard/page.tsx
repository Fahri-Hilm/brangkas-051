import React from "react";
import Link from "next/link";
import { Users, CheckCircle2, Clock, AlertCircle, DollarSign } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { formatCurrencyIc } from "@/lib/rules";

export const dynamic = "force-dynamic";

export default async function DashboardOverviewPage() {
  const session = await getSession();
  const period = await ensureCurrentPeriod();

  const [activeMembers, contributions, items, financialTxs, recentAudits] =
    await Promise.all([
      prisma.member.count({ where: { status: "ACTIVE" } }),
      prisma.contribution.findMany({
        where: { periodId: period.id },
        select: { status: true },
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
    ]);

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
