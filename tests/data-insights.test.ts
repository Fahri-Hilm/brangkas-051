import assert from "node:assert/strict";
import test from "node:test";
import {
  arsenalBoard,
  assetComposition,
  buildHeatmap,
  contributorLeaderboard,
  diffSnapshots,
  indexedTrend,
  mergeTimeline,
  parseAlertThresholds,
  parseLogDetail,
  parseUnitPrices,
  scanTrend,
  smartAlerts,
  snapshotFromPayload,
  vaultHealth,
  type LogLike,
} from "../src/lib/data-insights";
import type { VaultScanPayload } from "../src/lib/vault-scan";

const payload = (over: Partial<VaultScanPayload>): VaultScanPayload => ({
  source: "moonloader",
  scannerName: "Jack_North",
  items: [],
  weapons: [],
  logs: [],
  ...over,
});

const logs: LogLike[] = [
  { occurredAt: "2026-12-15 21:35", memberName: "Jack_North", action: "SIMPAN", category: "Kas", detail: "Uang Bersih ($26,300)" },
  { occurredAt: "2026-12-15 21:12", memberName: "Jack_North", action: "AMBIL", category: "Item", detail: "Marijuana (170x)" },
  { occurredAt: "2026-12-15 20:01", memberName: "Marco_Vane", action: "SIMPAN", category: "Item", detail: "Material (200x)" },
  { occurredAt: "2026-12-15 21:40", memberName: "Marco_Vane", action: "SIMPAN", category: "Senjata", detail: "Shotgun (440 ammo)" },
];

test("parses log detail amounts", () => {
    assert.deepEqual(parseLogDetail("Uang Bersih ($26,300)"), { label: "Uang Bersih", amount: 26300, isCash: true });
    assert.equal(parseLogDetail("Marijuana (170x)").amount, 170);
    assert.equal(parseLogDetail("Shotgun (440 ammo)").amount, 440);
    assert.equal(parseLogDetail("Tanpa angka").amount, null);
  });

test("builds heatmap with peak and counts", () => {
    const h = buildHeatmap(logs);
    assert.equal(h.simpan, 3);
    assert.equal(h.ambil, 1);
    assert.equal(h.cells["Jack_North"][21], 2);
    assert.deepEqual(h.peak, { member: "Jack_North", hour: 21, count: 2 });
  });

test("ranks contributors by cash stored, no invented amounts", () => {
    const rows = contributorLeaderboard(logs);
    assert.equal(rows[0].member, "Jack_North");
    assert.equal(rows[0].cashStored, 26300);
    assert.equal(rows[1].itemsStored, 640);
  });

test("trends and diffs applied scan snapshots", () => {
    const a = snapshotFromPayload("1", new Date("2026-12-14"), "Jack_North", payload({
      items: [{ name: "Material", quantity: 1280 }, { name: "Kevlar", quantity: 15 }],
      money: { clean: 168400, dirty: 0 },
    }));
    const b = snapshotFromPayload("2", new Date("2026-12-15"), "Jack_North", payload({
      items: [{ name: "Material", quantity: 1646 }, { name: "Kevlar", quantity: 10 }],
      money: { clean: 210315, dirty: 0 },
    }));
    const trend = scanTrend([b, a]);
    assert.deepEqual(trend.map((t) => t.clean), [168400, 210315]);
    assert.equal(trend[1].material, 1646);
    const diff = diffSnapshots(a, b);
    assert.ok(Math.abs((diff.find((d) => d.name === "Kevlar")!.pct! - -33.33)) < 0.1);
    assert.equal(diff.find((d) => d.name === "Material")?.delta, 366);
  });

test("health score is transparent and rescales without cash target", () => {
    const now = new Date("2026-12-15T12:00:00Z");
    const withTarget = vaultHealth({
      lowStockCount: 1, trackedItemCount: 10, drasticDrops: 1,
      cashTargetPct: 84, lastScanAt: now, now, noScanDays: 3,
    });
    assert.equal(withTarget.parts.length, 4);
    assert.ok(withTarget.score > 55);
    const noTarget = vaultHealth({
      lowStockCount: 0, trackedItemCount: 10, drasticDrops: 0,
      cashTargetPct: null, lastScanAt: now, now, noScanDays: 3,
    });
    assert.equal(noTarget.parts.length, 3);
    assert.equal(noTarget.score, 100);
  });

test("alerts use configurable thresholds with stated defaults", () => {
    assert.deepEqual(parseAlertThresholds(null), { dropPct: 30, dirtyCashMax: 25000, noScanDays: 3 });
    const alerts = smartAlerts({
      diff: [{ name: "Kevlar", category: "KEVLAR", before: 15, after: 10, delta: -5, pct: -33.3 }],
      dirtyCash: 30000,
      lastScanAt: new Date("2026-12-10"),
      now: new Date("2026-12-15"),
      thresholds: parseAlertThresholds(null),
    });
    assert.deepEqual(alerts.map((a) => a.level), ["KRITIS", "WASPADA", "WASPADA"]);
  });

test("composition never invents dollar values without prices", () => {
    const items = [
      { name: "Material", category: "MATERIAL", currentQuantity: 100 },
      { name: "AK47", category: "AMMO", currentQuantity: 323 },
    ];
    const unpriced = assetComposition(items, 210315, {});
    assert.equal(unpriced.priced, false);
    assert.equal(unpriced.totalValue, null);
    assert.equal(unpriced.slices.every((s) => s.value === null), true);
    assert.ok(unpriced.unpricedItems.includes("Material"));

    const priced = assetComposition(items, 1000, parseUnitPrices('{"Material":10,"AK47":100}'));
    assert.equal(priced.priced, true);
    assert.equal(priced.totalValue, 1000 + 1000 + 32300);
  });

test("arsenal flags low ammo against threshold", () => {
    const board = arsenalBoard(
      [
        { name: "AK47", category: "AMMO", currentQuantity: 50 },
        { name: "Shotgun", category: "AMMO", currentQuantity: 440 },
        { name: "Kevlar", category: "KEVLAR", currentQuantity: 10 },
      ],
      100
    );
    assert.equal(board.totalAmmo, 490);
    assert.equal(board.weapons.find((w) => w.name === "AK47")?.status, "KRITIS");
    assert.equal(board.kevlar, 10);
  });

test("timeline merges newest first and indexed trend hides absolutes", () => {
    const merged = mergeTimeline([
      { at: new Date("2026-12-14"), source: "SCAN", title: "a", detail: "", direction: "INFO" },
      { at: new Date("2026-12-15"), source: "LOG GAME", title: "b", detail: "", direction: "IN" },
    ]);
    assert.equal(merged[0].title, "b");
    assert.deepEqual(indexedTrend([168400, 210315]), [100, 124.9]);
    assert.deepEqual(indexedTrend([null, null]), [null, null]);
  });
