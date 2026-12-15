import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Pure helpers for MoonLoader vault scans (Averon Roleplay dialogs).
 * No DB access here so parser/mapping/diff logic is unit-testable with
 * fixtures taken from real screenshots.
 */

export const scanItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(0).max(10_000_000),
});

export const scanWeaponSchema = z.object({
  name: z.string().trim().min(1).max(80),
  ammo: z.number().int().min(0).max(10_000_000),
});

export const scanLogSchema = z.object({
  time: z.string().trim().min(1).max(40),
  member: z.string().trim().min(1).max(80),
  action: z.enum(["SIMPAN", "AMBIL"]),
  category: z.string().trim().max(40).optional(),
  detail: z.string().trim().min(1).max(200),
});

export const vaultScanPayloadSchema = z
  .object({
    clientScanId: z.string().trim().min(8).max(120).optional(),
    source: z.string().trim().min(1).max(60).default("moonloader"),
    scannerName: z.string().trim().min(1).max(80),
    capturedAt: z.string().trim().max(40).optional(),
    /** Lua sets true only when Lemari (all pages) + Holster + Money Vault seen. */
    complete: z.boolean().optional(),
    items: z.array(scanItemSchema).max(300).default([]),
    weapons: z.array(scanWeaponSchema).max(200).default([]),
    money: z
      .object({
        clean: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
        dirty: z.number().int().min(0).max(2_000_000_000).nullable().optional(),
      })
      .optional(),
    logs: z.array(scanLogSchema).max(1000).default([]),
  })
  .refine(
    (p) =>
      p.items.length > 0 ||
      p.weapons.length > 0 ||
      p.logs.length > 0 ||
      p.money?.clean != null ||
      p.money?.dirty != null,
    { message: "Scan kosong: tidak ada item, senjata, uang, atau log." }
  );

export type VaultScanPayload = z.infer<typeof vaultScanPayloadSchema>;
export type ScanItem = z.infer<typeof scanItemSchema>;
export type ScanLog = z.infer<typeof scanLogSchema>;

export type ScanCategory =
  | "DAUN_KANABIS"
  | "MATERIAL"
  | "UANG_IC"
  | "AMMO"
  | "KEVLAR"
  | "OTHER_EQUIPMENT";

export function normalizeItemName(name: string): string {
  return name
    .replace(/\{[0-9a-fA-F]{6}\}/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const CATEGORY_BY_NAME: Record<string, ScanCategory> = {
  "daun ganja": "DAUN_KANABIS",
  marijuana: "DAUN_KANABIS",
  "daun kanabis": "DAUN_KANABIS",
  material: "MATERIAL",
  "olahan metal": "MATERIAL",
  batu: "MATERIAL",
  plastik: "MATERIAL",
  kevlar: "KEVLAR",
  ammo: "AMMO",
  "dirty money": "UANG_IC",
  "uang kotor": "UANG_IC",
};

export function categoryForItemName(
  name: string,
  kind: "item" | "weapon" = "item"
): ScanCategory {
  if (kind === "weapon") return "AMMO";
  return CATEGORY_BY_NAME[normalizeItemName(name)] ?? "OTHER_EQUIPMENT";
}

export function isSensitiveScanItem(name: string, kind: "item" | "weapon"): boolean {
  const category = categoryForItemName(name, kind);
  // Conservative: weapons/ammo, kevlar, hard drugs, dirty money = War Mode.
  return (
    category === "AMMO" ||
    category === "KEVLAR" ||
    ["heroin", "sabu", "dirty money", "uang kotor"].includes(normalizeItemName(name))
  );
}

export interface AggregatedScanEntry {
  name: string;
  quantity: number;
  category: ScanCategory;
  kind: "item" | "weapon";
  unit: string;
  publicVisible: boolean;
}

/** Merge duplicate names (e.g. two Baseball Bat holster slots) by summing. */
export function aggregateScanEntries(payload: VaultScanPayload): AggregatedScanEntry[] {
  const byKey = new Map<string, AggregatedScanEntry>();
  const add = (name: string, quantity: number, kind: "item" | "weapon") => {
    const clean = name.replace(/\{[0-9a-fA-F]{6}\}/g, "").replace(/\s+/g, " ").trim();
    if (!clean || clean.toLowerCase() === "kosong") return;
    const key = normalizeItemName(clean);
    const existing = byKey.get(key);
    if (existing) {
      existing.quantity += quantity;
      return;
    }
    const category = categoryForItemName(clean, kind);
    byKey.set(key, {
      name: clean,
      quantity,
      category,
      kind,
      unit: kind === "weapon" ? "ammo" : category === "KEVLAR" ? "unit" : "pcs",
      publicVisible: !isSensitiveScanItem(clean, kind),
    });
  };
  for (const item of payload.items) add(item.name, item.quantity, "item");
  for (const weapon of payload.weapons) add(weapon.name, weapon.ammo, "weapon");
  if (payload.money?.dirty != null) add("Dirty Money", payload.money.dirty, "item");
  return [...byKey.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export interface ScanSummary {
  itemKinds: number;
  weaponKinds: number;
  logCount: number;
  cleanMoney: number | null;
  dirtyMoney: number | null;
  totalUnits: number;
}

export function summarizeScan(payload: VaultScanPayload): ScanSummary {
  const entries = aggregateScanEntries(payload);
  return {
    itemKinds: entries.filter((e) => e.kind === "item").length,
    weaponKinds: entries.filter((e) => e.kind === "weapon").length,
    logCount: payload.logs.length,
    cleanMoney: payload.money?.clean ?? null,
    dirtyMoney: payload.money?.dirty ?? null,
    totalUnits: entries.reduce((acc, e) => acc + e.quantity, 0),
  };
}

export interface ScanDiffRow {
  name: string;
  category: ScanCategory;
  current: number | null;
  scanned: number;
  diff: number | null;
  isNew: boolean;
}

export function diffScanAgainstStock(
  payload: VaultScanPayload,
  currentByNormalizedName: Map<string, number>
): ScanDiffRow[] {
  return aggregateScanEntries(payload).map((entry) => {
    const current = currentByNormalizedName.get(normalizeItemName(entry.name));
    return {
      name: entry.name,
      category: entry.category,
      current: current ?? null,
      scanned: entry.quantity,
      diff: current == null ? null : entry.quantity - current,
      isNew: current == null,
    };
  });
}

/**
 * Content-only hash: identical vault contents hash identically regardless of
 * clientScanId, scanner name, source, entry order, or duplicate log rows.
 * This is the server-side double-entry guard for re-sends and re-imports.
 */
export function hashScanPayload(payload: VaultScanPayload): string {
  const entries = aggregateScanEntries(payload).map((e) => [
    normalizeItemName(e.name),
    e.quantity,
  ]);
  const logHashes = [...new Set(payload.logs.map(vaultLogDedupeHash))].sort();
  const canonical = JSON.stringify({
    entries,
    cleanMoney: payload.money?.clean ?? null,
    logHashes,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function vaultLogDedupeHash(log: ScanLog): string {
  return createHash("sha256")
    .update(
      [log.time, log.member, log.action, log.category ?? "", log.detail]
        .join("|")
        .toLowerCase()
    )
    .digest("hex");
}


/* ---------------- Guarded auto-apply ---------------- */

/**
 * Transparent auto-apply guardrails. A scan is auto-applied only when ALL
 * pass; any failure leaves it PENDING with human-readable reasons.
 * - complete scan (Lemari all pages + Holster + Money Vault, flag from Lua
 *   AND sections present in payload)
 * - no new/unknown items, no existing stocked item missing from scan
 * - no item drop >50% with absolute drop >= 10 (tiny counts exempt)
 * - no item surge >3x with absolute gain >= 100
 * - clean-cash change within max(50% of balance, $50,000)
 */
export const AUTO_APPLY_GUARDRAILS = {
  maxDropRatio: 0.5,
  minDropAbsolute: 10,
  maxSurgeMultiple: 3,
  minSurgeAbsolute: 100,
  maxCashChangeRatio: 0.5,
  minCashChangeAbsolute: 50_000,
} as const;

export interface AutoApplyDecision {
  allowed: boolean;
  reasons: string[];
}

export function evaluateAutoApply(
  payload: VaultScanPayload,
  currentByNormalizedName: Map<string, { name: string; quantity: number }>,
  cashBalance: number
): AutoApplyDecision {
  const reasons: string[] = [];
  const g = AUTO_APPLY_GUARDRAILS;

  const sectionsPresent =
    payload.items.length > 0 &&
    payload.weapons.length > 0 &&
    payload.money?.clean != null &&
    payload.money?.dirty != null;
  if (payload.complete !== true || !sectionsPresent) {
    reasons.push(
      "Scan belum lengkap (wajib Lemari semua halaman + Weapon Brankas + Saldo Finansial)."
    );
  }

  const entries = aggregateScanEntries(payload);
  const scannedKeys = new Set(entries.map((e) => normalizeItemName(e.name)));

  for (const entry of entries) {
    if (entry.quantity < 0) {
      reasons.push(`${entry.name}: jumlah negatif tidak valid.`);
      continue;
    }
    const current = currentByNormalizedName.get(normalizeItemName(entry.name))?.quantity;
    if (current == null) {
      reasons.push(`${entry.name}: item baru/belum dikenal website.`);
      continue;
    }
    const drop = current - entry.quantity;
    if (current > 0 && drop >= g.minDropAbsolute && entry.quantity < current * (1 - g.maxDropRatio)) {
      reasons.push(
        `${entry.name}: turun drastis ${current} → ${entry.quantity} (>50%).`
      );
    }
    const gain = entry.quantity - current;
    if (gain >= g.minSurgeAbsolute && entry.quantity > Math.max(current, 1) * g.maxSurgeMultiple) {
      reasons.push(
        `${entry.name}: naik ekstrem ${current} → ${entry.quantity} (>3x).`
      );
    }
  }

  for (const [normalized, item] of currentByNormalizedName) {
    if (item.quantity > 0 && !scannedKeys.has(normalized)) {
      reasons.push(`${item.name} (${item.quantity}) hilang dari scan.`);
    }
  }

  if (payload.money?.clean != null) {
    const diff = Math.abs(payload.money.clean - cashBalance);
    const limit = Math.max(
      Math.abs(cashBalance) * g.maxCashChangeRatio,
      g.minCashChangeAbsolute
    );
    if (diff > limit) {
      reasons.push(
        `Kas bersih berubah ekstrem $${cashBalance.toLocaleString("en-US")} → $${payload.money.clean.toLocaleString("en-US")}.`
      );
    }
  }

  return { allowed: reasons.length === 0, reasons };
}

/* ---------------- API keys ---------------- */

export function generateScanApiKey(): { plain: string; hash: string } {
  const plain = `b051_${randomBytes(32).toString("base64url")}`;
  return { plain, hash: hashScanApiKey(plain) };
}

export function hashScanApiKey(plain: string): string {
  return createHash("sha256").update(plain).digest("hex");
}

export function scanApiKeyMatches(plain: string, storedHash: string): boolean {
  const candidate = Buffer.from(hashScanApiKey(plain), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}

/* ---------------- Dialog text parsers (mirror of the Lua script) ---------------- */

export function stripDialogColors(text: string): string {
  return text.replace(/\{[0-9a-fA-F]{6}\}/g, "");
}

function dialogLines(text: string): string[] {
  return stripDialogColors(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseAmount(raw: string): number {
  return Number(raw.replace(/[^0-9-]/g, "")) || 0;
}

/** "Lemari Badside: Page 1 of 2" — tab/space separated Nama Item + Jumlah. */
export function parseLemariDialog(text: string): ScanItem[] {
  const items: ScanItem[] = [];
  for (const line of dialogLines(text)) {
    if (/nama item/i.test(line) || /selanjutnya|sebelumnya/i.test(line)) continue;
    const match = line.match(/^(.+?)[\t ]+([\d.,]+)$/);
    if (!match) continue;
    items.push({ name: match[1].trim(), quantity: parseAmount(match[2]) });
  }
  return items;
}

/** "Holster Family" — # / Weapon / Ammo rows, Kosong slots skipped. */
export function parseHolsterDialog(text: string): { name: string; ammo: number }[] {
  const weapons: { name: string; ammo: number }[] = [];
  for (const line of dialogLines(text)) {
    const match = line.match(/^\d+[\t ]+(.+?)[\t ]+([\d.,]+)$/);
    if (!match) continue;
    const name = match[1].trim();
    if (name.toLowerCase() === "kosong") continue;
    weapons.push({ name, ammo: parseAmount(match[2]) });
  }
  return weapons;
}

/** "Badside Money Vault" — first $ amount clean, second dirty. */
export function parseMoneyVaultDialog(text: string): {
  clean: number | null;
  dirty: number | null;
} {
  const amounts = [...stripDialogColors(text).matchAll(/\$([\d.,]+)/g)].map((m) =>
    parseAmount(m[1])
  );
  return { clean: amounts[0] ?? null, dirty: amounts[1] ?? null };
}

/** "Logs Brankas (n/11)" rows. */
export function parseVaultLogsDialog(text: string): ScanLog[] {
  const logs: ScanLog[] = [];
  for (const line of dialogLines(text)) {
    const match = line.match(
      /^(\d{4}-\d{2}-\d{2} \d{2}:\d{2})[\t ]+(\S+)[\t ]+[+-]?\s*(SIMPAN|AMBIL)[\t ]+(?:\[([^\]]+)\]\s*)?(.+)$/
    );
    if (!match) continue;
    logs.push({
      time: match[1],
      member: match[2],
      action: match[3] as "SIMPAN" | "AMBIL",
      category: match[4]?.trim(),
      detail: match[5].trim(),
    });
  }
  return logs;
}
