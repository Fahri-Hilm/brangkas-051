/**
 * Pure aggregations for War Room data presentation (10 Stitch concepts).
 * No DB access, no invented prices/rules: every figure derives from applied
 * VaultScans, VaultLogEntries, inventory, or explicit settings.
 */
import { aggregateScanEntries, normalizeItemName, type VaultScanPayload } from "./vault-scan";

export const ASSET_UNIT_PRICES_KEY = "asset_unit_prices";
export const DATA_ALERT_THRESHOLDS_KEY = "data_alert_thresholds";

export interface AlertThresholds {
  dropPct: number; // drastic stock drop between scans, default 30
  dirtyCashMax: number; // dirty money buildup, default 25000
  noScanDays: number; // scan freshness, default 3
}
export const DEFAULT_ALERT_THRESHOLDS: AlertThresholds = {
  dropPct: 30,
  dirtyCashMax: 25000,
  noScanDays: 3,
};

function parseJsonObject(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw);
    return p && typeof p === "object" && !Array.isArray(p) ? p : {};
  } catch {
    return {};
  }
}

export function parseAlertThresholds(raw: string | null | undefined): AlertThresholds {
  const o = parseJsonObject(raw);
  const num = (v: unknown, fallback: number, max: number) =>
    typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(v, max) : fallback;
  return {
    dropPct: num(o.dropPct, DEFAULT_ALERT_THRESHOLDS.dropPct, 100),
    dirtyCashMax: Math.floor(num(o.dirtyCashMax, DEFAULT_ALERT_THRESHOLDS.dirtyCashMax, 2_000_000_000)),
    noScanDays: num(o.noScanDays, DEFAULT_ALERT_THRESHOLDS.noScanDays, 365),
  };
}

/** Unit prices keyed by item name (normalized). Empty = not configured. */
export function parseUnitPrices(raw: string | null | undefined): Record<string, number> {
  const o = parseJsonObject(raw);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) {
    if (typeof v === "number" && Number.isFinite(v) && v >= 0 && k.trim()) {
      out[normalizeItemName(k)] = v;
    }
  }
  return out;
}

// ---------- scan snapshots / trends / diff ----------

export interface ScanSnapshot {
  id: string;
  at: Date;
  scannerName: string;
  clean: number | null;
  dirty: number | null;
  items: Map<string, { name: string; quantity: number; category: string; kind: string }>;
}

export function snapshotFromPayload(
  id: string,
  at: Date,
  scannerName: string,
  payload: VaultScanPayload
): ScanSnapshot {
  const items = new Map<string, { name: string; quantity: number; category: string; kind: string }>();
  for (const e of aggregateScanEntries(payload)) {
    items.set(normalizeItemName(e.name), {
      name: e.name,
      quantity: e.quantity,
      category: e.category,
      kind: e.kind,
    });
  }
  return {
    id,
    at,
    scannerName,
    clean: payload.money?.clean ?? null,
    dirty: payload.money?.dirty ?? null,
    items,
  };
}

export interface TrendPoint {
  at: Date;
  clean: number | null;
  material: number | null;
  daun: number | null;
}

export function scanTrend(snapshots: ScanSnapshot[]): TrendPoint[] {
  return [...snapshots]
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .map((s) => {
      const sumCat = (cat: string) => {
        let total = 0;
        let found = false;
        for (const i of s.items.values()) {
          if (i.category === cat) {
            total += i.quantity;
            found = true;
          }
        }
        return found ? total : null;
      };
      return { at: s.at, clean: s.clean, material: sumCat("MATERIAL"), daun: sumCat("DAUN_KANABIS") };
    });
}

export interface ScanDiffRow {
  name: string;
  category: string;
  before: number;
  after: number;
  delta: number;
  pct: number | null; // null when before = 0
}

export function diffSnapshots(prev: ScanSnapshot, next: ScanSnapshot): ScanDiffRow[] {
  const keys = new Set([...prev.items.keys(), ...next.items.keys()]);
  const rows: ScanDiffRow[] = [];
  for (const k of keys) {
    const b = prev.items.get(k);
    const a = next.items.get(k);
    const before = b?.quantity ?? 0;
    const after = a?.quantity ?? 0;
    if (before === after) continue;
    rows.push({
      name: a?.name ?? b!.name,
      category: a?.category ?? b!.category,
      before,
      after,
      delta: after - before,
      pct: before > 0 ? ((after - before) / before) * 100 : null,
    });
  }
  return rows.sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta));
}

// ---------- vault logs: heatmap + leaderboard ----------

export interface LogLike {
  occurredAt: string; // "2026-12-15 01:35" WIB wall time from game
  memberName: string;
  action: string; // SIMPAN | AMBIL
  category: string | null;
  detail: string;
}

/** Parse "Uang Bersih ($26,300)" / "Marijuana (170x)" / "Shotgun (440 ammo)". */
export function parseLogDetail(detail: string): { label: string; amount: number | null; isCash: boolean } {
  const cash = detail.match(/\(\$([\d.,]+)\)/);
  if (cash) {
    return { label: detail.replace(/\s*\(\$[\d.,]+\)/, "").trim(), amount: Number(cash[1].replace(/[.,]/g, "")), isCash: true };
  }
  const qty = detail.match(/\(([\d.,]+)\s*(?:x|ammo)?\)/i);
  if (qty) {
    return { label: detail.replace(/\s*\([\d.,]+\s*(?:x|ammo)?\)/i, "").trim(), amount: Number(qty[1].replace(/[.,]/g, "")), isCash: false };
  }
  return { label: detail.trim(), amount: null, isCash: false };
}

export function logHour(occurredAt: string): number | null {
  const m = occurredAt.match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const h = Number(m[1]);
  return h >= 0 && h <= 23 ? h : null;
}

export interface HeatmapData {
  members: string[];
  /** cells[member][hour] = activity count */
  cells: Record<string, number[]>;
  max: number;
  peak: { member: string; hour: number; count: number } | null;
  simpan: number;
  ambil: number;
}

export function buildHeatmap(logs: LogLike[], topMembers = 8): HeatmapData {
  const totals = new Map<string, number>();
  let simpan = 0;
  let ambil = 0;
  for (const l of logs) {
    totals.set(l.memberName, (totals.get(l.memberName) ?? 0) + 1);
    if (l.action === "SIMPAN") simpan++;
    else if (l.action === "AMBIL") ambil++;
  }
  const members = [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, topMembers).map(([m]) => m);
  const cells: Record<string, number[]> = {};
  for (const m of members) cells[m] = new Array(24).fill(0);
  let max = 0;
  let peak: HeatmapData["peak"] = null;
  for (const l of logs) {
    const h = logHour(l.occurredAt);
    if (h === null || !cells[l.memberName]) continue;
    cells[l.memberName][h]++;
    if (cells[l.memberName][h] > max) {
      max = cells[l.memberName][h];
      peak = { member: l.memberName, hour: h, count: max };
    }
  }
  return { members, cells, max, peak, simpan, ambil };
}

export interface ContributorRow {
  member: string;
  simpanCount: number;
  ambilCount: number;
  cashStored: number;
  itemsStored: number;
}

export function contributorLeaderboard(logs: LogLike[]): ContributorRow[] {
  const by = new Map<string, ContributorRow>();
  for (const l of logs) {
    const row = by.get(l.memberName) ?? {
      member: l.memberName,
      simpanCount: 0,
      ambilCount: 0,
      cashStored: 0,
      itemsStored: 0,
    };
    if (l.action === "SIMPAN") {
      row.simpanCount++;
      const { amount, isCash } = parseLogDetail(l.detail);
      if (amount !== null) {
        if (isCash) row.cashStored += amount;
        else row.itemsStored += amount;
      }
    } else if (l.action === "AMBIL") {
      row.ambilCount++;
    }
    by.set(l.memberName, row);
  }
  return [...by.values()].sort(
    (a, b) => b.cashStored - a.cashStored || b.simpanCount - a.simpanCount
  );
}

// ---------- health score (transparent formula) ----------

export interface HealthInput {
  lowStockCount: number;
  trackedItemCount: number;
  drasticDrops: number; // items dropped > threshold between last two scans
  cashTargetPct: number | null; // null = target not set
  lastScanAt: Date | null;
  now: Date;
  noScanDays: number;
}

export interface HealthResult {
  score: number; // 0-100
  label: "SEHAT" | "WASPADA" | "KRITIS";
  parts: Array<{ label: string; points: number; max: number; note: string }>;
}

/**
 * Formula (documented on page): 100 points =
 * stok aman 35 + tanpa penurunan drastis 25 + target kas 20 + scan segar 20.
 * Target kas unset -> its 20 points are redistributed proportionally by
 * scaling the earned subtotal, never assumed achieved.
 */
export function vaultHealth(input: HealthInput): HealthResult {
  const parts: HealthResult["parts"] = [];
  const stockRatio =
    input.trackedItemCount > 0
      ? Math.max(0, 1 - input.lowStockCount / input.trackedItemCount)
      : 1;
  parts.push({
    label: "Stok aman",
    points: Math.round(35 * stockRatio),
    max: 35,
    note: `${input.lowStockCount} dari ${input.trackedItemCount} item di bawah ambang`,
  });
  parts.push({
    label: "Tanpa penurunan drastis",
    points: Math.max(0, 25 - input.drasticDrops * 10),
    max: 25,
    note: `${input.drasticDrops} item turun melewati ambang antar-scan`,
  });
  if (input.cashTargetPct !== null) {
    parts.push({
      label: "Target kas mingguan",
      points: Math.round(20 * Math.min(1, Math.max(0, input.cashTargetPct / 100))),
      max: 20,
      note: `${Math.round(input.cashTargetPct)}% dari target`,
    });
  }
  let freshPoints = 0;
  let freshNote = "Belum ada scan diterapkan";
  if (input.lastScanAt) {
    const ageDays = (input.now.getTime() - input.lastScanAt.getTime()) / 86_400_000;
    freshPoints = ageDays <= input.noScanDays ? 20 : ageDays <= input.noScanDays * 2 ? 10 : 0;
    freshNote = `Scan terakhir ${ageDays < 1 ? "hari ini" : `${Math.floor(ageDays)} hari lalu`}`;
  }
  parts.push({ label: "Scan segar", points: freshPoints, max: 20, note: freshNote });

  const earned = parts.reduce((a, p) => a + p.points, 0);
  const max = parts.reduce((a, p) => a + p.max, 0);
  const score = max > 0 ? Math.round((earned / max) * 100) : 0;
  return { score, label: score >= 80 ? "SEHAT" : score >= 55 ? "WASPADA" : "KRITIS", parts };
}

// ---------- smart alerts ----------

export interface SmartAlert {
  level: "KRITIS" | "WASPADA" | "AMAN";
  title: string;
  detail: string;
}

export function smartAlerts(input: {
  diff: ScanDiffRow[];
  dirtyCash: number | null;
  lastScanAt: Date | null;
  now: Date;
  thresholds: AlertThresholds;
}): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const drops = input.diff.filter((d) => d.pct !== null && d.pct <= -input.thresholds.dropPct);
  for (const d of drops.slice(0, 5)) {
    alerts.push({
      level: "KRITIS",
      title: `${d.name} turun ${Math.abs(Math.round(d.pct!))}% antar-scan`,
      detail: `${d.before.toLocaleString("id-ID")} → ${d.after.toLocaleString("id-ID")} (ambang ${input.thresholds.dropPct}%)`,
    });
  }
  if (input.dirtyCash !== null) {
    alerts.push(
      input.dirtyCash > input.thresholds.dirtyCashMax
        ? {
            level: "WASPADA",
            title: "Dirty money menumpuk",
            detail: `$${input.dirtyCash.toLocaleString("en-US")} melewati ambang $${input.thresholds.dirtyCashMax.toLocaleString("en-US")} — pertimbangkan cuci/setor.`,
          }
        : {
            level: "AMAN",
            title: "Dirty money terkendali",
            detail: `$${input.dirtyCash.toLocaleString("en-US")} di bawah ambang $${input.thresholds.dirtyCashMax.toLocaleString("en-US")}.`,
          }
    );
  }
  if (!input.lastScanAt) {
    alerts.push({
      level: "WASPADA",
      title: "Belum ada scan diterapkan",
      detail: "Jalankan MoonLoader scanner lalu terapkan hasilnya di Scan Brangkas.",
    });
  } else {
    const ageDays = (input.now.getTime() - input.lastScanAt.getTime()) / 86_400_000;
    alerts.push(
      ageDays > input.thresholds.noScanDays
        ? {
            level: "WASPADA",
            title: `Belum scan ${Math.floor(ageDays)} hari`,
            detail: `Ambang ${input.thresholds.noScanDays} hari — data stok bisa sudah basi.`,
          }
        : {
            level: "AMAN",
            title: "Data scan segar",
            detail: `Scan terakhir ${ageDays < 1 ? "hari ini" : `${Math.floor(ageDays)} hari lalu`} (ambang ${input.thresholds.noScanDays} hari).`,
          }
    );
  }
  return alerts;
}

// ---------- asset composition (prices only when configured) ----------

export interface CompositionSlice {
  label: string;
  quantity: number;
  value: number | null; // null when any price in slice unset
  pct: number; // of value total, or of quantity total when unpriced
}

const COMPOSITION_GROUPS: Array<{ label: string; match: (i: { name: string; category: string }) => boolean }> = [
  { label: "Kas Bersih", match: () => false }, // filled from clean cash separately
  { label: "Material & Olahan", match: (i) => i.category === "MATERIAL" },
  { label: "Daun Ganja/Marijuana", match: (i) => i.category === "DAUN_KANABIS" },
  { label: "Senjata & Ammo", match: (i) => i.category === "AMMO" },
  { label: "Kevlar", match: (i) => i.category === "KEVLAR" },
  { label: "Lainnya", match: (i) => !["MATERIAL", "DAUN_KANABIS", "AMMO", "KEVLAR", "UANG_IC"].includes(i.category) },
];

export function assetComposition(
  items: Array<{ name: string; category: string; currentQuantity: number }>,
  cleanCash: number,
  prices: Record<string, number>
): { slices: CompositionSlice[]; priced: boolean; totalValue: number | null; unpricedItems: string[] } {
  const unpricedItems: string[] = [];
  const raw = COMPOSITION_GROUPS.map((g) => {
    if (g.label === "Kas Bersih") {
      return { label: g.label, quantity: cleanCash, value: cleanCash as number | null };
    }
    const group = items.filter(g.match);
    const quantity = group.reduce((a, i) => a + i.currentQuantity, 0);
    let value: number | null = 0;
    for (const i of group) {
      const price = prices[normalizeItemName(i.name)];
      if (price === undefined) {
        if (i.currentQuantity > 0) unpricedItems.push(i.name);
        value = null;
      } else if (value !== null) {
        value += price * i.currentQuantity;
      }
    }
    return { label: g.label, quantity, value };
  }).filter((s) => s.quantity > 0 || (s.value ?? 0) > 0);

  const priced = raw.every((s) => s.value !== null) && Object.keys(prices).length > 0;
  const totalValue = priced ? raw.reduce((a, s) => a + (s.value ?? 0), 0) : null;
  const basis = priced ? totalValue! : raw.reduce((a, s) => a + s.quantity, 0);
  const slices = raw.map((s) => ({
    ...s,
    value: priced ? s.value : null,
    pct: basis > 0 ? ((priced ? s.value! : s.quantity) / basis) * 100 : 0,
  }));
  return { slices, priced, totalValue, unpricedItems };
}

// ---------- arsenal ----------

export interface ArsenalRow {
  name: string;
  ammo: number;
  status: "KRITIS" | "AMAN";
}

export function arsenalBoard(
  items: Array<{ name: string; category: string; currentQuantity: number }>,
  ammoThreshold: number
): { weapons: ArsenalRow[]; totalAmmo: number; kevlar: number } {
  const weapons = items
    .filter((i) => i.category === "AMMO")
    .map((i) => ({
      name: i.name,
      ammo: i.currentQuantity,
      status: (i.currentQuantity < ammoThreshold ? "KRITIS" : "AMAN") as ArsenalRow["status"],
    }))
    .sort((a, b) => b.ammo - a.ammo);
  return {
    weapons,
    totalAmmo: weapons.reduce((a, w) => a + w.ammo, 0),
    kevlar: items.filter((i) => i.category === "KEVLAR").reduce((a, i) => a + i.currentQuantity, 0),
  };
}

// ---------- timeline merge ----------

export interface TimelineEntry {
  at: Date;
  source: "LOG GAME" | "SETORAN WEBSITE" | "SCAN";
  title: string;
  detail: string;
  direction: "IN" | "OUT" | "INFO";
}

export function mergeTimeline(entries: TimelineEntry[], limit = 30): TimelineEntry[] {
  return [...entries]
    .filter((e) => !Number.isNaN(e.at.getTime()))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, limit);
}

/** Indexed trend for public showcase: first point = 100, no absolute cash. */
export function indexedTrend(values: Array<number | null>): Array<number | null> {
  const first = values.find((v) => v !== null && v > 0);
  if (!first) return values.map(() => null);
  return values.map((v) => (v === null ? null : Math.round((v / first) * 1000) / 10));
}
