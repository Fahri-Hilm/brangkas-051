"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { TextReveal } from "@/components/SceneMotion";
import type { ContributionMethod, ContributionStatus } from "@/generated/prisma/client";

interface PeriodOption {
  id: string;
  weekKey: string;
  label: string;
}

interface ContributionRow {
  id: string;
  method: ContributionMethod | null;
  quantity: number;
  status: ContributionStatus;
  submittedAt: string | null;
  member: {
    id: string;
    rpNickname: string;
    currentRank: { name: string } | null;
  };
}

export default function PublicContributionsPage() {
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [rows, setRows] = useState<ContributionRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedPeriodId) params.set("periodId", selectedPeriodId);
    if (statusFilter !== "ALL") params.set("status", statusFilter);

    fetch(`/api/contributions?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        setPeriods(data.periods ?? []);
        if (!selectedPeriodId && data.selectedPeriodId) {
          setSelectedPeriodId(data.selectedPeriodId);
        }
        setRows(data.contributions ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedPeriodId, statusFilter]);

  return (
    <div className="min-h-screen bg-[#080808] text-[#F2F0EC] grain-overlay">
      <PublicNav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#A71924]">
              WEEKLY OBLIGATION
            </p>
            <TextReveal
              as="h1"
              className="font-display text-3xl sm:text-4xl tracking-wider uppercase"
            >
              Contributions
            </TextReveal>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedPeriodId}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              aria-label="Select weekly period"
              className="rounded bg-[#111111] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-xs text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="rounded bg-[#111111] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-xs text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
            >
              <option value="ALL">ALL STATUS</option>
              <option value="COMPLETE">COMPLETE</option>
              <option value="PENDING">PENDING</option>
              <option value="REVIEW">REVIEW</option>
              <option value="LATE">LATE</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="h-64 rounded-lg bg-[#191919] animate-pulse metal-border" />
        ) : rows.length === 0 ? (
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#666666]">
            No contribution records for this period.
          </div>
        ) : (
          <>
            {/* Mobile Stacked Cards */}
            <div className="grid grid-cols-1 gap-3 md:hidden">
              {rows.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg bg-[#191919] metal-border p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={`/members/${r.member.id}`}
                      className="font-display text-lg tracking-wide text-[#F2F0EC] hover:text-[#E32935]"
                    >
                      {r.member.rpNickname}
                    </Link>
                    <StatusBadge status={r.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-white/10">
                    <div>
                      <span className="text-[#666666] block">METHOD</span>
                      <span className="text-[#F2F0EC]">
                        {r.method ? r.method.replace("_", " ") : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#666666] block">QUANTITY</span>
                      <span className="text-[#F2F0EC]">
                        {r.quantity > 0
                          ? r.method === "UANG_IC"
                            ? `$${r.quantity.toLocaleString("id-ID")} IC`
                            : r.quantity.toLocaleString("id-ID")
                          : "—"}
                      </span>
                    </div>
                  </div>
                  {r.submittedAt && (
                    <p className="font-mono text-[11px] text-[#999999]">
                      Submitted: {new Date(r.submittedAt).toLocaleString("id-ID")}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-hidden rounded-lg bg-[#111111] metal-border">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-[#191919] font-mono text-[11px] uppercase tracking-wider text-[#999999]">
                    <th className="px-5 py-3.5">Nickname</th>
                    <th className="px-5 py-3.5">Hood Rank</th>
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">Quantity</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-sm">
                  {rows.map((r) => (
                    <tr
                      key={r.id}
                      className="hover:bg-[#191919]/70 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-medium">
                        <Link
                          href={`/members/${r.member.id}`}
                          className="text-[#F2F0EC] hover:text-[#E32935]"
                        >
                          {r.member.rpNickname}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#999999]">
                        {r.member.currentRank?.name ?? "New Face"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        {r.method ? r.method.replace("_", " ") : "—"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs">
                        {r.quantity > 0
                          ? r.method === "UANG_IC"
                            ? `$${r.quantity.toLocaleString("id-ID")} IC`
                            : r.quantity.toLocaleString("id-ID")
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#999999]">
                        {r.submittedAt
                          ? new Date(r.submittedAt).toLocaleString("id-ID")
                          : "—"}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <StatusBadge status={r.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
