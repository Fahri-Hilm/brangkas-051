"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Package,
  TrendingUp,
  Users,
} from "lucide-react";

interface WeeklyTrend {
  id: string;
  weekKey: string;
  label: string;
  startAt: string;
  endAt: string;
  isClosed: boolean;
  total: number;
  complete: number;
  late: number;
  pending: number;
  complianceRate: number;
  methods: {
    DAUN_KANABIS: number;
    MATERIAL: number;
    UANG_IC: number;
  };
  quantities: {
    DAUN_KANABIS: number;
    MATERIAL: number;
    UANG_IC: number;
  };
}

interface PeriodMovement {
  weekKey: string;
  label: string;
  inCount: number;
  outCount: number;
  adjustmentCount: number;
  inQty: number;
  outQty: number;
}

interface TopItem {
  id: string;
  name: string;
  category: string;
  currentQuantity: number;
  unit: string;
  inTotal: number;
  outTotal: number;
}

interface AnalyticsData {
  weeklyTrends: WeeklyTrend[];
  periodMovements: PeriodMovement[];
  topItems: TopItem[];
  overallStats: {
    activeMembers: number;
    avgComplianceRate: number;
    totalTransactions: number;
    totalInTx: number;
    totalOutTx: number;
    totalAdjTx: number;
    methodTotals: {
      DAUN_KANABIS: number;
      MATERIAL: number;
      UANG_IC: number;
    };
  };
}

export function ReportsCharts() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/reports/analytics");
        if (!res.ok) {
          throw new Error("Gagal memuat data analitik laporan");
        }
        const json = (await res.json()) as AnalyticsData;
        if (active) {
          setData(json);
          setError(null);
        }
      } catch (e) {
        if (active) {
          setError(e instanceof Error ? e.message : "Terjadi kesalahan");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-lg bg-[#191919] metal-border animate-pulse"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-72 rounded-lg bg-[#191919] metal-border animate-pulse" />
          <div className="h-72 rounded-lg bg-[#191919] metal-border animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-[#FF6B73]/40 bg-[#191919] p-4 text-xs text-[#FF6B73]">
        {error ?? "Data analitik belum tersedia."}
      </div>
    );
  }

  const { weeklyTrends, periodMovements, topItems, overallStats } = data;
  const { methodTotals } = overallStats;
  const totalMethodCount =
    methodTotals.DAUN_KANABIS + methodTotals.MATERIAL + methodTotals.UANG_IC;

  const daunPct =
    totalMethodCount > 0
      ? Math.round((methodTotals.DAUN_KANABIS / totalMethodCount) * 100)
      : 0;
  const materialPct =
    totalMethodCount > 0
      ? Math.round((methodTotals.MATERIAL / totalMethodCount) * 100)
      : 0;
  const uangPct =
    totalMethodCount > 0
      ? Math.max(0, 100 - daunPct - materialPct)
      : 0;

  const maxStockQty = Math.max(
    1,
    ...topItems.map((item) => item.currentQuantity)
  );
  const maxMovementCount = Math.max(
    1,
    ...periodMovements.map((m) => Math.max(m.inCount, m.outCount))
  );

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex items-center justify-between text-[#9E9A97]">
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Rata-rata Compliance
            </span>
            <TrendingUp className="h-4 w-4 text-[#22C55E]" />
          </div>
          <p className="mt-2 font-display text-2xl tracking-wider text-[#F2EFE9]">
            {overallStats.avgComplianceRate}%
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#9E9A97]">
            {weeklyTrends.length} periode terakhir
          </p>
        </div>

        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex items-center justify-between text-[#9E9A97]">
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Anggota Aktif
            </span>
            <Users className="h-4 w-4 text-[#F59E0B]" />
          </div>
          <p className="mt-2 font-display text-2xl tracking-wider text-[#F2EFE9]">
            {overallStats.activeMembers}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#9E9A97]">
            Wajib setoran mingguan
          </p>
        </div>

        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex items-center justify-between text-[#9E9A97]">
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Mutasi Brangkas
            </span>
            <Activity className="h-4 w-4 text-[#E32935]" />
          </div>
          <p className="mt-2 font-display text-2xl tracking-wider text-[#F2EFE9]">
            {overallStats.totalTransactions}
          </p>
          <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px]">
            <span className="text-[#22C55E]">+{overallStats.totalInTx} IN</span>
            <span className="text-[#E32935]">-{overallStats.totalOutTx} OUT</span>
          </div>
        </div>

        <div className="rounded-lg bg-[#191919] metal-border p-4">
          <div className="flex items-center justify-between text-[#9E9A97]">
            <span className="font-mono text-[10px] uppercase tracking-wider">
              Metode Terbanyak
            </span>
            <BarChart3 className="h-4 w-4 text-[#FF6B73]" />
          </div>
          <p className="mt-2 font-display text-xl tracking-wider text-[#F2EFE9] truncate">
            {methodTotals.DAUN_KANABIS >= methodTotals.MATERIAL &&
            methodTotals.DAUN_KANABIS >= methodTotals.UANG_IC
              ? "DAUN GANJA"
              : methodTotals.MATERIAL >= methodTotals.UANG_IC
              ? "MATERIAL"
              : "UANG IC"}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-[#9E9A97]">
            {totalMethodCount} setoran terverifikasi
          </p>
        </div>
      </div>

      {/* Main Charts Row 1: Compliance Trend & Method Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Compliance Trend */}
        <div className="rounded-lg bg-[#191919] metal-border p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
                TREN MINGGUAN
              </p>
              <h2 className="font-display text-xl tracking-wide uppercase">
                Compliance Setoran Anggota
              </h2>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] text-[#9E9A97]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#22C55E]" /> Complete
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#F59E0B]" /> Late
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[#FF6B73]/60" /> Pending
              </span>
            </div>
          </div>

          {weeklyTrends.length === 0 ? (
            <p className="py-12 text-center font-mono text-xs text-[#9E9A97]">
              Belum ada periode setoran yang tercatat.
            </p>
          ) : (
            <div className="space-y-3 pt-1">
              {weeklyTrends.map((w) => {
                const denom = Math.max(1, w.total);
                const completeW = (w.complete / denom) * 100;
                const lateW = (w.late / denom) * 100;
                const pendingW = (w.pending / denom) * 100;

                return (
                  <div key={w.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[11px] font-semibold text-[#F2EFE9]">
                          {w.weekKey}
                        </span>
                        <span className="truncate text-[11px] text-[#9E9A97]">
                          {w.label}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                        <span className="text-[#9E9A97]">
                          {w.complete + w.late}/{w.total}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            w.complianceRate >= 75
                              ? "bg-[#22C55E]/15 text-[#22C55E]"
                              : w.complianceRate >= 40
                              ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                              : "bg-[#FF6B73]/15 text-[#FF6B73]"
                          }`}
                        >
                          {w.complianceRate}%
                        </span>
                      </div>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-white/5 flex">
                      {completeW > 0 && (
                        <div
                          style={{ width: `${completeW}%` }}
                          className="dash-progress-fill h-full bg-[#22C55E] transition-all duration-500"
                          title={`Complete: ${w.complete}`}
                        />
                      )}
                      {lateW > 0 && (
                        <div
                          style={{ width: `${lateW}%` }}
                          className="dash-progress-fill h-full bg-[#F59E0B] transition-all duration-500"
                          title={`Late: ${w.late}`}
                        />
                      )}
                      {pendingW > 0 && (
                        <div
                          style={{ width: `${pendingW}%` }}
                          className="dash-progress-fill h-full bg-[#FF6B73]/45 transition-all duration-500"
                          title={`Pending/Review: ${w.pending}`}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Contribution Method Comparison */}
        <div className="rounded-lg bg-[#191919] metal-border p-5 space-y-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
              DISTRIBUSI METODE
            </p>
            <h2 className="font-display text-xl tracking-wide uppercase">
              Daun Ganja vs Material vs Uang IC
            </h2>
          </div>

          {/* Overall Share Bar */}
          <div className="rounded-md border border-[#2E2C2B] bg-[#141414] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between font-mono text-[11px] text-[#9E9A97]">
              <span>Komposisi Keseluruhan</span>
              <span>{totalMethodCount} setoran</span>
            </div>
            <div className="h-4 w-full overflow-hidden rounded-full bg-white/5 flex">
              {daunPct > 0 && (
                <div
                  style={{ width: `${daunPct}%` }}
                  className="dash-progress-fill h-full bg-[#22C55E]"
                  title={`Daun Kanabis: ${daunPct}%`}
                />
              )}
              {materialPct > 0 && (
                <div
                  style={{ width: `${materialPct}%` }}
                  className="dash-progress-fill h-full bg-[#F59E0B]"
                  title={`Material: ${materialPct}%`}
                />
              )}
              {uangPct > 0 && (
                <div
                  style={{ width: `${uangPct}%` }}
                  className="dash-progress-fill h-full bg-[#E32935]"
                  title={`Uang IC: ${uangPct}%`}
                />
              )}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#22C55E] shrink-0" />
                <span className="truncate text-[#F2EFE9]">
                  Daun ({methodTotals.DAUN_KANABIS})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B] shrink-0" />
                <span className="truncate text-[#F2EFE9]">
                  Material ({methodTotals.MATERIAL})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#E32935] shrink-0" />
                <span className="truncate text-[#F2EFE9]">
                  Uang IC ({methodTotals.UANG_IC})
                </span>
              </div>
            </div>
          </div>

          {/* Per-Period Method Breakdown */}
          <div className="space-y-2.5">
            {weeklyTrends.map((w) => {
              const totalM =
                w.methods.DAUN_KANABIS +
                w.methods.MATERIAL +
                w.methods.UANG_IC;
              return (
                <div
                  key={`${w.id}-methods`}
                  className="flex items-center justify-between gap-3 rounded border border-white/5 bg-white/[0.02] px-3 py-2 text-xs"
                >
                  <span className="font-mono text-[11px] text-[#D6D3D1] shrink-0">
                    {w.weekKey}
                  </span>
                  <div className="flex items-center gap-2 font-mono text-[11px] flex-wrap justify-end">
                    <span className="rounded bg-[#22C55E]/15 px-2 py-0.5 text-[#22C55E]">
                      Daun: {w.methods.DAUN_KANABIS}
                    </span>
                    <span className="rounded bg-[#F59E0B]/15 px-2 py-0.5 text-[#F59E0B]">
                      Mat: {w.methods.MATERIAL}
                    </span>
                    <span className="rounded bg-[#E32935]/15 px-2 py-0.5 text-[#E32935]">
                      IC: {w.methods.UANG_IC}
                    </span>
                    <span className="text-[#9E9A97] text-[10px]">
                      ({totalM})
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Charts Row 2: Stock Movement & Top Vault Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Stock Movement Across Periods */}
        <div className="rounded-lg bg-[#191919] metal-border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
                PERGERAKAN STOK
              </p>
              <h2 className="font-display text-xl tracking-wide uppercase">
                Aktivitas Masuk vs Keluar
              </h2>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] text-[#9E9A97]">
              <span className="inline-flex items-center gap-1 text-[#22C55E]">
                <ArrowDownLeft className="h-3 w-3" /> IN
              </span>
              <span className="inline-flex items-center gap-1 text-[#E32935]">
                <ArrowUpRight className="h-3 w-3" /> OUT
              </span>
            </div>
          </div>

          {periodMovements.length === 0 ? (
            <p className="py-10 text-center font-mono text-xs text-[#9E9A97]">
              Belum ada mutasi stok antar-periode.
            </p>
          ) : (
            <div className="space-y-3">
              {periodMovements.map((pm) => {
                const inWidth = (pm.inCount / maxMovementCount) * 100;
                const outWidth = (pm.outCount / maxMovementCount) * 100;

                return (
                  <div key={pm.weekKey} className="space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="text-[#F2EFE9]">{pm.weekKey}</span>
                      <span className="text-[#9E9A97]">
                        <span className="text-[#22C55E]">
                          {pm.inCount} IN ({pm.inQty.toLocaleString("id-ID")})
                        </span>{" "}
                        /{" "}
                        <span className="text-[#E32935]">
                          {pm.outCount} OUT ({pm.outQty.toLocaleString("id-ID")})
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          style={{ width: `${inWidth}%` }}
                          className="dash-progress-fill h-full bg-[#22C55E]"
                        />
                      </div>
                      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          style={{ width: `${outWidth}%` }}
                          className="dash-progress-fill h-full bg-[#E32935]"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Vault Stock Levels */}
        <div className="rounded-lg bg-[#191919] metal-border p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#FF6B73]">
                LEMARI BADSIDE
              </p>
              <h2 className="font-display text-xl tracking-wide uppercase">
                Top Stok Brangkas Saat Ini
              </h2>
            </div>
            <Package className="h-5 w-5 text-[#FF6B73]" />
          </div>

          <div className="space-y-2.5">
            {topItems.map((item) => {
              const barPct = Math.max(
                4,
                Math.round((item.currentQuantity / maxStockQty) * 100)
              );
              return (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#F2EFE9] truncate">
                      {item.name}
                    </span>
                    <span className="font-mono text-[11px] text-[#F59E0B] shrink-0">
                      {item.currentQuantity.toLocaleString("id-ID")} {item.unit}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      style={{ width: `${barPct}%` }}
                      className="dash-progress-fill h-full bg-gradient-to-r from-[#A71924] to-[#E32935]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
