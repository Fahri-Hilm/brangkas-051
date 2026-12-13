"use client";

import React, { startTransition, useEffect, useState } from "react";
import Link from "next/link";
import { PublicNav } from "@/components/PublicNav";
import { StatusBadge } from "@/components/StatusBadge";
import { RevealOnScroll } from "@/components/SceneMotion";
import { PublicPageHero } from "@/components/PublicPageHero";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { OFFICIAL_CONTRIBUTION_RULES } from "@/lib/rules";
import { PeriodCountdown } from "@/components/PeriodCountdown";
import type { ContributionMethod, ContributionStatus } from "@/generated/prisma/client";

interface PeriodOption {
  id: string;
  weekKey: string;
  label: string;
  endAt: string;
  isClosed: boolean;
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
    startTransition(() => setLoading(true));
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

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const total = Math.max(1, rows.length);
  const completeCnt = rows.filter((r) => r.status === "COMPLETE").length;
  const lateCnt = rows.filter((r) => r.status === "LATE").length;
  const reviewCnt = rows.filter((r) => r.status === "REVIEW").length;
  const pendingCnt = rows.filter((r) => r.status === "PENDING").length;
  const compliancePct = rows.length
    ? Math.round(((completeCnt + lateCnt) / total) * 100)
    : 0;

  return (
    <div className="public051 min-h-screen">
      <PublicNav />
      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 pb-24 lg:pb-10 sm:px-6">
        <PublicPageHero
          kicker="Kewajiban Mingguan"
          title="Papan"
          accent="Setoran"
          description="Status setoran seluruh member pada periode Jumat–Kamis WIB. COMPLETE dan LATE berarti sudah terverifikasi bendahara."
        />
        <div className="mb-6 mt-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#9E9A97]">
            {selectedPeriod ? selectedPeriod.label : "Memuat periode…"}
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
            {selectedPeriod && !selectedPeriod.isClosed && (
              <PeriodCountdown endAtIso={selectedPeriod.endAt} />
            )}
            <select
              value={selectedPeriodId}
              onChange={(e) => setSelectedPeriodId(e.target.value)}
              aria-label="Pilih periode mingguan"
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
              aria-label="Filter status"
              className="rounded bg-[#111111] border border-white/15 px-3.5 py-2.5 min-h-[44px] font-mono text-xs text-[#F2F0EC] focus:border-[#A71924] focus:outline-none"
            >
              <option value="ALL">SEMUA STATUS</option>
              <option value="COMPLETE">COMPLETE</option>
              <option value="PENDING">PENDING</option>
              <option value="REVIEW">REVIEW</option>
              <option value="LATE">LATE</option>
            </select>
          </div>
        </div>

        {!loading && rows.length > 0 && (
          <RevealOnScroll y={24}>
            <section
              aria-label="Ringkasan kepatuhan dan total per metode"
              className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-[auto_1fr]"
            >
              <div className="pub-diagonal flex items-center gap-5 rounded-lg border border-[#2E2C2B] bg-[#141414] p-5">
                <svg
                  viewBox="0 0 120 120"
                  className="h-28 w-28 shrink-0 -rotate-90"
                  role="img"
                  aria-label={`Kepatuhan ${compliancePct} persen`}
                >
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#222222" strokeWidth="10" />
                  <circle
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke="#E32935"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${(compliancePct / 100) * 326.7} 326.7`}
                  />
                </svg>
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                    Kepatuhan Periode
                  </p>
                  <p className="font-mono text-4xl font-bold text-[#F2EFE9]">
                    <AnimatedNumber value={compliancePct} suffix="%" />
                  </p>
                  <p className="font-mono mt-1 text-xs text-[#9E9A97]">
                    {completeCnt + lateCnt}/{rows.length} selesai terverifikasi
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {(Object.keys(OFFICIAL_CONTRIBUTION_RULES) as Array<
                  keyof typeof OFFICIAL_CONTRIBUTION_RULES
                >).map((method) => {
                  const verified = rows.filter(
                    (r) =>
                      r.method === method &&
                      (r.status === "COMPLETE" || r.status === "LATE")
                  );
                  const totalQty = verified.reduce((acc, r) => acc + r.quantity, 0);
                  const rule = OFFICIAL_CONTRIBUTION_RULES[method];
                  return (
                    <div
                      key={method}
                      className="pub-glow-card rounded-lg border border-[#2E2C2B] bg-[#191919] p-5"
                    >
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9E9A97]">
                        Total Terverifikasi
                      </p>
                      <h2 className="font-display mt-1 text-xl uppercase tracking-wide">
                        {rule.label}
                      </h2>
                      <p className="font-mono mt-2 text-2xl font-bold text-[#F2EFE9]">
                        {method === "UANG_IC" ? "$" : ""}
                        <AnimatedNumber value={totalQty} />
                        <span className="ml-1 text-xs font-normal text-[#9E9A97]">
                          {method === "UANG_IC" ? "IC" : rule.unit.split(" ")[0]}
                        </span>
                      </p>
                      <p className="font-mono mt-1 text-[11px] text-[#9E9A97]">
                        {verified.length} member terverifikasi
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </RevealOnScroll>
        )}

        {/* Live Period Summary Strip */}
        {!loading && rows.length > 0 && (
          <div className="mb-6 rounded-lg bg-[#111111] metal-border p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="flex flex-wrap gap-4">
                <span className="text-[#36B56B]">
                  COMPLETE: <strong>{completeCnt}</strong>
                </span>
                <span className="text-orange-400">
                  LATE: <strong>{lateCnt}</strong>
                </span>
                <span className="text-[#E4B94D]">
                  REVIEW: <strong>{reviewCnt}</strong>
                </span>
                <span className="text-[#D94B4B]">
                  PENDING: <strong>{pendingCnt}</strong>
                </span>
              </div>
              <span className="text-[#F2F0EC] font-bold">
                Kepatuhan: {compliancePct}% ({completeCnt + lateCnt}/{rows.length})
              </span>
            </div>
            <div className="flex h-2 w-full rounded-full bg-[#222222] overflow-hidden">
              <div
                className="bg-[#36B56B] transition-all duration-500"
                style={{ width: `${(completeCnt / total) * 100}%` }}
              />
              <div
                className="bg-orange-400 transition-all duration-500"
                style={{ width: `${(lateCnt / total) * 100}%` }}
              />
              <div
                className="bg-[#E4B94D] transition-all duration-500"
                style={{ width: `${(reviewCnt / total) * 100}%` }}
              />
              <div
                className="bg-[#D94B4B] transition-all duration-500"
                style={{ width: `${(pendingCnt / total) * 100}%` }}
              />
            </div>
          </div>
        )}

        {loading ? (
          <div className="h-64 rounded-lg bg-[#191919] animate-pulse metal-border" />
        ) : rows.length === 0 ? (
          <div className="rounded-lg bg-[#111111] metal-border p-10 text-center text-sm text-[#666666]">
            Belum ada catatan setoran pada periode ini.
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
                      <span className="text-[#666666] block">METODE</span>
                      <span className="text-[#F2F0EC]">
                        {r.method ? r.method.replace("_", " ") : "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#666666] block">JUMLAH</span>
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
                      Dikirim: {new Date(r.submittedAt).toLocaleString("id-ID")}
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
                    <th className="px-5 py-3.5">Nama IC</th>
                    <th className="px-5 py-3.5">Pangkat</th>
                    <th className="px-5 py-3.5">Metode</th>
                    <th className="px-5 py-3.5">Jumlah</th>
                    <th className="px-5 py-3.5">Dikirim</th>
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
                        {r.member.currentRank?.name ?? "Prospek"}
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
