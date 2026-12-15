import React from "react";
import type { Metadata } from "next";
import { enforceMemberGatePage } from "@/lib/member-gate-server";
import { prisma } from "@/lib/prisma";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { vaultScanPayloadSchema } from "@/lib/vault-scan";
import {
  contributorLeaderboard,
  indexedTrend,
  scanTrend,
  snapshotFromPayload,
} from "@/lib/data-insights";
import { LineChart } from "@/components/DataCharts";
import { EmptyState } from "@/components/EmptyState";
import { PublicPageHero } from "@/components/PublicPageHero";
import { PublicNav } from "@/components/PublicNav";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Showcase 051 — BRANGKAS 051",
  description:
    "Tren pertumbuhan kas terindeks dan kontributor teratas BRANGKAS 051, tanpa stok sensitif.",
};

/**
 * Public showcase: indexed cash growth (first scan = 100, absolute cash
 * never shown), contributor activity counts (no amounts), member and
 * compliance aggregates. No sensitive stock, weapons, dirty money, or
 * per-member money amounts leave the server.
 */
export default async function ShowcasePage() {
  // Member area: contributor names are per-member data, code-gated.
  await enforceMemberGatePage("/showcase");
  const period = await ensureCurrentPeriod();
  const [scans, logs, activeMembers, periodContribs] = await Promise.all([
    prisma.vaultScan
      .findMany({
        where: { status: "APPLIED" },
        orderBy: { appliedAt: "asc" },
        take: 14,
        select: { id: true, scannerName: true, payload: true, appliedAt: true, createdAt: true },
      })
      .catch(() => []),
    prisma.vaultLogEntry
      .findMany({ select: { occurredAt: true, memberName: true, action: true, category: true, detail: true }, take: 2000 })
      .catch(() => []),
    prisma.member.count({ where: { status: "ACTIVE" } }),
    prisma.contribution.findMany({
      where: { periodId: period.id },
      select: { status: true },
    }),
  ]);

  const snapshots = scans
    .map((s) => {
      const parsed = vaultScanPayloadSchema.safeParse(s.payload);
      return parsed.success
        ? snapshotFromPayload(s.id, s.appliedAt ?? s.createdAt, s.scannerName, parsed.data)
        : null;
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
  const trend = scanTrend(snapshots);
  const indexed = indexedTrend(trend.map((t) => t.clean));
  const growth =
    indexed.length >= 2 && indexed[indexed.length - 1] !== null
      ? indexed[indexed.length - 1]! - 100
      : null;
  const contributors = contributorLeaderboard(logs)
    .sort((a, b) => b.simpanCount - a.simpanCount)
    .slice(0, 5);
  const completed = periodContribs.filter(
    (c) => c.status === "COMPLETE" || c.status === "LATE"
  ).length;
  const compliance =
    periodContribs.length > 0 ? Math.round((completed / periodContribs.length) * 100) : 0;

  return (
    <div className="public051 min-h-screen">
      <PublicNav variant="portofolio" />
    <main className="mx-auto w-full max-w-5xl px-4 pb-16">
      <PublicPageHero
        kicker="Showcase Publik"
        title="051 Makin"
        accent="Kuat"
        description="Pertumbuhan kas keluarga dalam indeks (scan pertama = 100) dan para kontributor paling aktif. Angka stok sensitif tidak pernah tampil di sini."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Member aktif", activeMembers.toLocaleString("id-ID")],
          ["Kepatuhan periode ini", `${compliance}%`],
          ["Scan brangkas diterapkan", snapshots.length.toLocaleString("id-ID")],
          ["Pertumbuhan kas", growth !== null ? `${growth >= 0 ? "+" : ""}${growth.toFixed(1).replace(".", ",")}%` : "—"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 text-center">
            <p className="font-mono text-2xl font-bold text-[#F2EFE9]">{value}</p>
            <p className="mt-1 font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">{label}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 sm:p-5">
        <h2 className="font-display text-lg tracking-[0.14em] uppercase">Indeks Kas Keluarga</h2>
        <p className="mt-1 text-xs text-[#9E9A97]">
          Scan pertama dijadikan 100. Nilai kas sebenarnya hanya untuk bendahara.
        </p>
        <div className="mt-4">
          {indexed.filter((v) => v !== null).length < 2 ? (
            <EmptyState
              title="Tren Segera Tampil"
              description="Butuh minimal dua scan brangkas diterapkan untuk menggambar pertumbuhan kas."
            />
          ) : (
            <LineChart
              labels={trend.map((t) =>
                new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" }).format(t.at)
              )}
              series={[{ label: "Indeks kas", color: "#E32935", values: indexed }]}
              format={(v) => v.toFixed(0)}
            />
          )}
        </div>
      </section>

      <section className="mt-6 rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 sm:p-5">
        <h2 className="font-display text-lg tracking-[0.14em] uppercase">Kontributor Paling Aktif</h2>
        <p className="mt-1 text-xs text-[#9E9A97]">
          Berdasarkan frekuensi menyimpan ke brangkas in-game, tanpa nominal.
        </p>
        {contributors.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="Belum Ada Data" description="Aktivitas kontributor akan tampil setelah scan pertama diterapkan." />
          </div>
        ) : (
          <ol className="mt-4 space-y-1.5">
            {contributors.map((c, i) => (
              <li key={c.member} className={`flex items-center gap-3 rounded border px-3.5 py-2.5 ${i === 0 ? "border-[#F59E0B]/60 bg-[#F59E0B]/5" : "border-[#2E2C2B] bg-[#0D0D0D]"}`}>
                <span className="font-display text-lg text-[#FF6B73]">#{i + 1}</span>
                <span className="flex-1 font-mono text-sm font-bold">{c.member}</span>
                <span className="font-mono text-xs text-[#9E9A97]">{c.simpanCount}× menyimpan</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
    </div>
  );
}
