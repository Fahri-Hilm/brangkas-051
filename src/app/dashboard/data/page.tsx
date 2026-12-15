import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { ensureCurrentPeriod } from "@/lib/period-service";
import { vaultScanPayloadSchema } from "@/lib/vault-scan";
import {
  LOW_STOCK_SETTING_KEY,
  WEEKLY_CASH_TARGET_SETTING_KEY,
  cashTargetProgress,
  findLowStockItems,
} from "@/lib/treasurer-ops";
import {
  ASSET_UNIT_PRICES_KEY,
  DATA_ALERT_THRESHOLDS_KEY,
  arsenalBoard,
  assetComposition,
  buildHeatmap,
  contributorLeaderboard,
  diffSnapshots,
  mergeTimeline,
  parseAlertThresholds,
  parseUnitPrices,
  scanTrend,
  smartAlerts,
  snapshotFromPayload,
  vaultHealth,
  type TimelineEntry,
} from "@/lib/data-insights";
import { DonutChart, LineChart } from "@/components/DataCharts";
import { DataSettingsEditor } from "@/components/DataSettingsEditor";
import { EmptyState } from "@/components/EmptyState";
import { TextReveal } from "@/components/SceneMotion";

export const dynamic = "force-dynamic";

const fmt = (n: number) => n.toLocaleString("id-ID");
const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const dateLabel = (d: Date) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short" }).format(d);

function Section({
  id,
  title,
  children,
  note,
}: {
  id: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 rounded-lg border border-[#2E2C2B] bg-[#141414] p-4 sm:p-5">
      <h2 className="font-display text-lg tracking-[0.14em] uppercase text-[#F2EFE9]">{title}</h2>
      {note && <p className="mt-1 text-xs leading-relaxed text-[#9E9A97]">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const NAV = [
  ["war-room", "War Room"],
  ["kesehatan", "Kesehatan"],
  ["alert", "Alert"],
  ["diff", "Diff Scan"],
  ["heatmap", "Heatmap"],
  ["kontributor", "Kontributor"],
  ["arsenal", "Arsenal"],
  ["komposisi", "Komposisi"],
  ["timeline", "Timeline"],
  ["pengaturan", "Pengaturan"],
] as const;

export default async function WarRoomDataPage() {
  const session = await getSession();
  const period = await ensureCurrentPeriod();
  const now = new Date();

  const [scans, logs, items, settings, financialTxs, periodContribs, recentVerified] =
    await Promise.all([
      prisma.vaultScan.findMany({
        where: { status: "APPLIED" },
        orderBy: { appliedAt: "desc" },
        take: 14,
        select: { id: true, scannerName: true, payload: true, appliedAt: true, createdAt: true },
      }).catch(() => []),
      prisma.vaultLogEntry.findMany({ orderBy: { occurredAt: "desc" }, take: 2000 }).catch(() => []),
      prisma.inventoryItem.findMany({ orderBy: [{ category: "asc" }, { name: "asc" }] }),
      prisma.systemSetting.findMany({
        where: {
          key: {
            in: [ASSET_UNIT_PRICES_KEY, DATA_ALERT_THRESHOLDS_KEY, LOW_STOCK_SETTING_KEY, WEEKLY_CASH_TARGET_SETTING_KEY],
          },
        },
        select: { key: true, value: true },
      }),
      prisma.financialTransaction.findMany({
        where: { verificationStatus: "VERIFIED" },
        select: { txType: true, amount: true },
      }),
      prisma.contribution.findMany({
        where: { periodId: period.id, method: "UANG_IC", status: { in: ["COMPLETE", "LATE"] } },
        select: { quantity: true },
      }),
      prisma.contribution.findMany({
        where: { status: { in: ["COMPLETE", "LATE"] }, verifiedAt: { not: null } },
        orderBy: { verifiedAt: "desc" },
        take: 20,
        select: {
          method: true,
          quantity: true,
          verifiedAt: true,
          member: { select: { rpNickname: true } },
        },
      }),
    ]);

  const settingByKey = Object.fromEntries(settings.map((s) => [s.key, s.value]));
  const thresholds = parseAlertThresholds(settingByKey[DATA_ALERT_THRESHOLDS_KEY]);
  const prices = parseUnitPrices(settingByKey[ASSET_UNIT_PRICES_KEY]);

  const snapshots = scans
    .map((s) => {
      const parsed = vaultScanPayloadSchema.safeParse(s.payload);
      if (!parsed.success) return null;
      return snapshotFromPayload(s.id, s.appliedAt ?? s.createdAt, s.scannerName, parsed.data);
    })
    .filter((s): s is NonNullable<typeof s> => s !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());

  const trend = scanTrend(snapshots);
  const lastTwo = snapshots.slice(-2);
  const diff = lastTwo.length === 2 ? diffSnapshots(lastTwo[0], lastTwo[1]) : [];
  const drasticDrops = diff.filter((d) => d.pct !== null && d.pct <= -thresholds.dropPct).length;
  const lastScanAt = snapshots.length ? snapshots[snapshots.length - 1].at : null;
  const dirtyCash =
    snapshots.length && snapshots[snapshots.length - 1].dirty !== null
      ? snapshots[snapshots.length - 1].dirty
      : (items.find((i) => i.name.toLowerCase() === "dirty money")?.currentQuantity ?? null);

  const cleanCash = financialTxs.reduce((acc, t) => {
    if (t.txType === "INCOMING") return acc + t.amount;
    if (t.txType === "OUTGOING") return acc - t.amount;
    return acc + t.amount;
  }, 0);
  const lowStock = findLowStockItems(items, settingByKey[LOW_STOCK_SETTING_KEY]);
  const cashTarget = cashTargetProgress(
    settingByKey[WEEKLY_CASH_TARGET_SETTING_KEY],
    periodContribs.reduce((a, c) => a + c.quantity, 0)
  );
  const health = vaultHealth({
    lowStockCount: lowStock.length,
    trackedItemCount: items.length,
    drasticDrops,
    cashTargetPct: cashTarget ? cashTarget.percent : null,
    lastScanAt,
    now,
    noScanDays: thresholds.noScanDays,
  });
  const alerts = smartAlerts({ diff, dirtyCash, lastScanAt, now, thresholds });
  const heatmap = buildHeatmap(logs);
  const contributors = contributorLeaderboard(logs);
  const composition = assetComposition(items, Math.max(0, cleanCash), prices);
  const arsenal = arsenalBoard(items, 100);

  const timelineEntries: TimelineEntry[] = [
    ...logs.slice(0, 40).map((l) => ({
      at: new Date(l.occurredAt.replace(" ", "T") + ":00+07:00"),
      source: "LOG GAME" as const,
      title: `${l.memberName} ${l.action}`,
      detail: `${l.category ? `[${l.category}] ` : ""}${l.detail}`,
      direction: (l.action === "SIMPAN" ? "IN" : "OUT") as TimelineEntry["direction"],
    })),
    ...recentVerified.map((c) => ({
      at: c.verifiedAt!,
      source: "SETORAN WEBSITE" as const,
      title: `${c.member.rpNickname} terverifikasi`,
      detail: `${c.method ?? "-"} ${fmt(c.quantity)}`,
      direction: "IN" as const,
    })),
    ...snapshots.map((s) => ({
      at: s.at,
      source: "SCAN" as const,
      title: `Scan diterapkan oleh ${s.scannerName}`,
      detail: s.clean !== null ? `Kas bersih ${money(s.clean)}` : "Snapshot stok",
      direction: "INFO" as const,
    })),
  ];
  const timeline = mergeTimeline(timelineEntries, 30);
  const maxDiff = Math.max(1, ...diff.map((d) => Math.abs(d.delta)));

  return (
    <div className="space-y-5">
      <header>
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#FF6B73]">Data MoonLoader • Averon</p>
        <TextReveal as="h1" className="font-display text-3xl tracking-wider uppercase">
          War Room Data
        </TextReveal>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#9E9A97]">
          Semua angka dari scan yang sudah diterapkan, logs brankas in-game, dan
          inventory website. Tidak ada harga atau aturan karangan — yang belum
          ada datanya dinyatakan apa adanya.
        </p>
        <nav className="mt-3 flex flex-wrap gap-1.5" aria-label="Bagian War Room">
          {NAV.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded border border-[#2E2C2B] bg-[#141414] px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#CFC9C4] transition-colors hover:border-[#A71924] hover:text-white"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      {/* 1 War Room tren */}
      <Section id="war-room" title="Tren Kas & Stok Antar-Scan"
        note={`${snapshots.length} scan diterapkan. Grafik butuh minimal 2 scan; kas bersih dari snapshot Money Vault tiap scan.`}>
        {trend.length < 2 ? (
          <EmptyState
            title="Butuh Minimal 2 Scan"
            description="Terapkan scan MoonLoader berikutnya, tren kas bersih dan stok material/daun akan tergambar di sini."
            action={<Link href="/dashboard/scan" className="rounded bg-[#A71924] px-4 py-2 font-display text-xs tracking-[0.14em] uppercase text-white hover:bg-[#E32935]">Ke Scan Brangkas</Link>}
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <LineChart
              labels={trend.map((t) => dateLabel(t.at))}
              series={[{ label: "Kas bersih", color: "#E32935", values: trend.map((t) => t.clean) }]}
              format={money}
            />
            <LineChart
              labels={trend.map((t) => dateLabel(t.at))}
              series={[
                { label: "Material & olahan", color: "#F59E0B", values: trend.map((t) => t.material) },
                { label: "Daun ganja/marijuana", color: "#22C55E", values: trend.map((t) => t.daun) },
              ]}
            />
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ["Kas bersih (website)", money(cleanCash)],
            ["Dirty money", dirtyCash !== null ? money(dirtyCash) : "—"],
            ["Scan diterapkan", fmt(snapshots.length)],
            ["Log brankas", fmt(logs.length)],
          ].map(([label, value]) => (
            <div key={label} className="rounded border border-[#2E2C2B] bg-[#0D0D0D] p-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">{label}</p>
              <p className="mt-1 font-mono text-xl font-bold text-[#F2EFE9]">{value}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* 2 Kesehatan */}
      <Section id="kesehatan" title="Kesehatan Brangkas"
        note="Rumus transparan: stok aman 35 + tanpa penurunan drastis 25 + target kas 20 + scan segar 20. Target kas belum diatur = poinnya diskalakan, tidak dianggap tercapai.">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="text-center sm:w-40">
            <p className={`font-mono text-6xl font-bold ${health.label === "SEHAT" ? "text-[#22C55E]" : health.label === "WASPADA" ? "text-[#F59E0B]" : "text-[#E32935]"}`}>
              {health.score}
            </p>
            <p className="font-display tracking-[0.2em] uppercase text-[#9E9A97]">/ 100 • {health.label}</p>
          </div>
          <ul className="flex-1 space-y-2.5">
            {health.parts.map((p) => (
              <li key={p.label}>
                <div className="flex justify-between font-mono text-xs">
                  <span className="uppercase tracking-wider text-[#CFC9C4]">{p.label}</span>
                  <span className="text-[#9E9A97]">{p.points}/{p.max} • {p.note}</span>
                </div>
                <div className="mt-1 h-2 rounded bg-[#222222]">
                  <div className="h-2 rounded bg-[#A71924]" style={{ width: `${(p.points / p.max) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        {lowStock.length > 0 && (
          <p className="mt-4 font-mono text-xs text-[#F59E0B]">
            Stok kritis: {lowStock.map((i) => `${i.name} ${fmt(i.currentQuantity)}`).join(" • ")}
          </p>
        )}
      </Section>

      {/* 3 Alert cerdas */}
      <Section id="alert" title="Alert Cerdas"
        note={`Ambang aktif: turun >${thresholds.dropPct}% antar-scan, dirty >${money(thresholds.dirtyCashMax)}, belum scan >${thresholds.noScanDays} hari. Ubah di Pengaturan Data di bawah.`}>
        <ul className="space-y-2">
          {alerts.map((a, i) => (
            <li
              key={i}
              className={`rounded border px-3.5 py-2.5 ${
                a.level === "KRITIS"
                  ? "border-[#E32935]/70 bg-[#A71924]/15"
                  : a.level === "WASPADA"
                    ? "border-[#F59E0B]/60 bg-[#F59E0B]/10"
                    : "border-[#22C55E]/40 bg-[#22C55E]/5"
              }`}
            >
              <p className="font-display text-sm tracking-wider uppercase">
                <span className={a.level === "KRITIS" ? "text-[#FF6B73]" : a.level === "WASPADA" ? "text-[#F59E0B]" : "text-[#22C55E]"}>
                  {a.level}
                </span>{" "}
                — {a.title}
              </p>
              <p className="mt-0.5 text-xs text-[#CFC9C4]">{a.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      {/* 4 Diff antar-scan */}
      <Section id="diff" title="Diff Antar-Scan"
        note={lastTwo.length === 2 ? `Scan ${dateLabel(lastTwo[0].at)} → ${dateLabel(lastTwo[1].at)}, hanya item yang berubah.` : "Butuh minimal 2 scan diterapkan."}>
        {diff.length === 0 ? (
          <EmptyState title="Belum Ada Perubahan" description="Dua scan terakhir identik, atau riwayat scan belum cukup." />
        ) : (
          <ul className="space-y-1.5">
            {diff.map((d) => (
              <li key={d.name} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[180px_1fr_170px]">
                <span className="truncate font-mono text-xs uppercase tracking-wider text-[#CFC9C4]">{d.name}</span>
                <span className="relative hidden h-4 rounded bg-[#0D0D0D] sm:block">
                  <span
                    className={`absolute top-0 h-4 rounded ${d.delta >= 0 ? "left-1/2 bg-[#22C55E]/80" : "right-1/2 bg-[#E32935]/80"}`}
                    style={{ width: `${(Math.abs(d.delta) / maxDiff) * 50}%` }}
                  />
                  <span className="absolute left-1/2 top-0 h-4 w-px bg-[#524E4C]" />
                </span>
                <span className="text-right font-mono text-xs">
                  {fmt(d.before)} → {fmt(d.after)}{" "}
                  <b className={d.delta >= 0 ? "text-[#22C55E]" : "text-[#FF6B73]"}>
                    {d.delta >= 0 ? "+" : ""}{fmt(d.delta)}
                    {d.pct !== null ? ` (${d.pct >= 0 ? "+" : ""}${Math.round(d.pct)}%)` : " (baru)"}
                  </b>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* 5 Heatmap */}
      <Section id="heatmap" title="Heatmap Aktivitas Brangkas"
        note={logs.length ? `${fmt(heatmap.simpan)} SIMPAN / ${fmt(heatmap.ambil)} AMBIL dari logs in-game. Jam WIB sesuai log server.` : undefined}>
        {heatmap.members.length === 0 ? (
          <EmptyState title="Belum Ada Log" description="Import scan yang memuat Logs Brankas, pola jam aktivitas member akan muncul di sini." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[720px] border-collapse font-mono text-[10px]">
              <thead>
                <tr>
                  <th className="pr-2 text-left uppercase tracking-wider text-[#9E9A97]">Member</th>
                  {Array.from({ length: 24 }, (_, h) => (
                    <th key={h} className="w-6 pb-1 text-center text-[#9E9A97]">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmap.members.map((m) => (
                  <tr key={m}>
                    <td className="pr-2 py-0.5 text-xs text-[#CFC9C4]">{m}</td>
                    {heatmap.cells[m].map((count, h) => (
                      <td key={h} className="p-0.5">
                        <div
                          title={`${m} jam ${h}.00 — ${count} aktivitas`}
                          className="flex h-6 w-6 items-center justify-center rounded-sm text-[10px] font-bold"
                          style={{
                            background:
                              count === 0
                                ? "#191919"
                                : `rgba(227,41,53,${0.25 + 0.75 * (count / Math.max(1, heatmap.max))})`,
                            color: count === 0 ? "#524E4C" : "#fff",
                          }}
                        >
                          {count || ""}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {heatmap.peak && (
              <p className="mt-3 font-mono text-xs text-[#FF6B73]">
                Puncak: {heatmap.peak.member} jam {String(heatmap.peak.hour).padStart(2, "0")}.00 WIB — {heatmap.peak.count} aktivitas.
              </p>
            )}
          </div>
        )}
      </Section>

      {/* 6 Leaderboard kontributor logs */}
      <Section id="kontributor" title="Leaderboard Kontributor Logs"
        note="Dari aksi SIMPAN di Logs Brankas in-game. Ini insight aktivitas, bukan setoran resmi website.">
        {contributors.length === 0 ? (
          <EmptyState title="Belum Ada Kontributor" description="Logs SIMPAN dari scan akan mengisi ranking ini." />
        ) : (
          <ol className="space-y-1.5">
            {contributors.slice(0, 8).map((c, i) => (
              <li key={c.member} className={`flex flex-wrap items-center gap-x-3 rounded border px-3.5 py-2.5 ${i === 0 ? "border-[#F59E0B]/60 bg-[#F59E0B]/5" : "border-[#2E2C2B] bg-[#0D0D0D]"}`}>
                <span className="font-display text-lg text-[#FF6B73]">#{i + 1}</span>
                <span className="flex-1 font-mono text-sm font-bold text-[#F2EFE9]">{c.member}</span>
                <span className="font-mono text-xs text-[#9E9A97]">{c.simpanCount}× SIMPAN • {c.ambilCount}× AMBIL</span>
                <span className="font-mono text-xs text-[#22C55E]">{money(c.cashStored)} kas</span>
                <span className="font-mono text-xs text-[#CFC9C4]">{fmt(c.itemsStored)} item</span>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {/* 7 Arsenal */}
      <Section id="arsenal" title="Arsenal Board"
        note={`Senjata & ammo dari inventory hasil scan. KRITIS bila ammo di bawah 100. Total firepower ${fmt(arsenal.totalAmmo)} ammo, Kevlar ${fmt(arsenal.kevlar)}.`}>
        {arsenal.weapons.length === 0 ? (
          <EmptyState title="Belum Ada Senjata Ter-scan" description="Buka Weapon Brankas in-game lalu scan, arsenal akan terisi." />
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {arsenal.weapons.map((w) => (
              <div key={w.name} className={`rounded border p-3.5 ${w.status === "KRITIS" ? "border-[#E32935]/70 bg-[#A71924]/10" : "border-[#2E2C2B] bg-[#0D0D0D]"}`}>
                <p className="font-display tracking-wider uppercase text-[#F2EFE9]">{w.name}</p>
                <p className="mt-1 font-mono text-2xl font-bold">{fmt(w.ammo)}</p>
                <p className={`font-mono text-[11px] uppercase tracking-wider ${w.status === "KRITIS" ? "text-[#FF6B73]" : "text-[#22C55E]"}`}>
                  ammo • {w.status}
                </p>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* 8 Komposisi aset */}
      <Section id="komposisi" title="Komposisi Aset Brangkas"
        note={
          composition.priced
            ? `Total nilai ${money(composition.totalValue!)} berdasarkan harga satuan yang diatur OWNER.`
            : "Berbasis JUMLAH, bukan nilai dolar — harga satuan belum lengkap. Isi harga di Pengaturan Data untuk nilai aset sebenarnya."
        }>
        <DonutChart slices={composition.slices} />
        {!composition.priced && composition.unpricedItems.length > 0 && (
          <p className="mt-3 font-mono text-xs text-[#F59E0B]">
            Belum ada harga: {composition.unpricedItems.join(", ")}
          </p>
        )}
      </Section>

      {/* 9 Timeline gabungan */}
      <Section id="timeline" title="Timeline Mutasi Gabungan"
        note="Logs in-game + setoran website terverifikasi + scan diterapkan, terbaru di atas.">
        {timeline.length === 0 ? (
          <EmptyState title="Timeline Kosong" description="Aktivitas brangkas akan mengalir di sini." />
        ) : (
          <ol className="relative space-y-0 border-l border-[#2E2C2B] pl-5">
            {timeline.map((e, i) => (
              <li key={i} className="relative py-2">
                <span className={`absolute -left-[25px] top-3.5 h-2.5 w-2.5 rounded-full ${e.direction === "IN" ? "bg-[#22C55E]" : e.direction === "OUT" ? "bg-[#E32935]" : "bg-[#F59E0B]"}`} />
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#9E9A97]">
                  {e.source} • {new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(e.at)} WIB
                </p>
                <p className="text-sm text-[#F2EFE9]"><b>{e.title}</b> <span className="text-[#9E9A97]">— {e.detail}</span></p>
              </li>
            ))}
          </ol>
        )}
      </Section>

      {/* Pengaturan data */}
      <Section id="pengaturan" title="Pengaturan Data"
        note="Harga satuan menentukan komposisi aset bernilai dolar; ambang menentukan alert cerdas. Keduanya tersimpan sebagai settings dan tercatat audit.">
        <DataSettingsEditor
          isOwner={session?.role === "OWNER"}
          itemNames={items.filter((i) => i.category !== "UANG_IC").map((i) => i.name)}
          initialPrices={prices}
          initialThresholds={thresholds}
        />
      </Section>
    </div>
  );
}
