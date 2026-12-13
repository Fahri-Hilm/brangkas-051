import assert from "node:assert/strict";
import test from "node:test";

import {
  cashTargetProgress,
  classifyReminderWindow,
  computeWeeklyRecap,
  findLowStockItems,
  parseLowStockThresholds,
  thresholdForItem,
} from "../src/lib/treasurer-ops";

test("low-stock thresholds default by category and honor JSON overrides", () => {
  const defaults = parseLowStockThresholds(null);
  assert.equal(thresholdForItem({ name: "Ammo 9mm", category: "AMMO" }, defaults), 100);
  assert.equal(thresholdForItem({ name: "Kevlar", category: "KEVLAR" }, defaults), 5);
  assert.equal(thresholdForItem({ name: "Material", category: "MATERIAL" }, defaults), 200);
  assert.equal(thresholdForItem({ name: "Daun Ganja", category: "DAUN_KANABIS" }, defaults), 100);
  assert.equal(thresholdForItem({ name: "Kas", category: "UANG_IC" }, defaults), 0);
  assert.equal(thresholdForItem({ name: "Heroin", category: "OTHER_EQUIPMENT" }, defaults), 0);

  const custom = parseLowStockThresholds(
    JSON.stringify({ AMMO: 20, "Ammo 9mm": 7, KEVLAR: 0 })
  );
  // Item-name key wins over the category key.
  assert.equal(thresholdForItem({ name: "Ammo 9mm", category: "AMMO" }, custom), 7);
  assert.equal(thresholdForItem({ name: "Ammo 5.56", category: "AMMO" }, custom), 20);
  assert.equal(thresholdForItem({ name: "Kevlar", category: "KEVLAR" }, custom), 0);
});

test("invalid low-stock settings fall back to defaults safely", () => {
  for (const raw of ["not json", "[]", "42", '"x"', ""]) {
    const parsed = parseLowStockThresholds(raw);
    assert.equal(thresholdForItem({ name: "A", category: "AMMO" }, parsed), 100);
  }
  const mixed = parseLowStockThresholds(
    JSON.stringify({ AMMO: -5, KEVLAR: "banyak", MATERIAL: 12.9, DAUN_KANABIS: null })
  );
  assert.equal(thresholdForItem({ name: "A", category: "AMMO" }, mixed), 100);
  assert.equal(thresholdForItem({ name: "K", category: "KEVLAR" }, mixed), 5);
  assert.equal(thresholdForItem({ name: "M", category: "MATERIAL" }, mixed), 12);
  assert.equal(thresholdForItem({ name: "D", category: "DAUN_KANABIS" }, mixed), 100);
});

test("findLowStockItems flags quantity at or below a positive threshold", () => {
  const low = findLowStockItems(
    [
      { name: "Ammo", category: "AMMO", currentQuantity: 100, unit: "pcs" },
      { name: "Kevlar", category: "KEVLAR", currentQuantity: 6, unit: "pcs" },
      { name: "Material", category: "MATERIAL", currentQuantity: 0, unit: "pcs" },
      { name: "Kas", category: "UANG_IC", currentQuantity: 0, unit: "$ IC" },
    ],
    null
  );
  assert.deepEqual(
    low.map((i) => [i.name, i.threshold]),
    [
      ["Ammo", 100],
      ["Material", 200],
    ]
  );
});

test("cash target progress caps percent and hides unset targets", () => {
  assert.deepEqual(cashTargetProgress("100000", 25000), {
    target: 100000,
    collected: 25000,
    remaining: 75000,
    percent: 25,
  });
  assert.equal(cashTargetProgress("100000", 150000)?.percent, 100);
  assert.equal(cashTargetProgress("100000", 150000)?.remaining, 0);
  assert.equal(cashTargetProgress("100000", -5)?.collected, 0);
  for (const raw of [null, undefined, "", "0", "-1", "abc"]) {
    assert.equal(cashTargetProgress(raw, 25000), null);
  }
});

test("reminder window classification boundaries", () => {
  const endAt = new Date("2026-12-17T16:59:59.999Z");
  const at = (msBefore: number) => new Date(endAt.getTime() - msBefore);
  const H = 3600 * 1000;
  assert.equal(classifyReminderWindow(endAt, at(25 * H)), null);
  assert.equal(classifyReminderWindow(endAt, at(24 * H)), "H24");
  assert.equal(classifyReminderWindow(endAt, at(6 * H + 1)), "H24");
  assert.equal(classifyReminderWindow(endAt, at(6 * H)), "H6");
  assert.equal(classifyReminderWindow(endAt, at(1)), "H6");
  assert.equal(classifyReminderWindow(endAt, endAt), "OVERDUE");
  assert.equal(classifyReminderWindow(endAt, at(-H)), "OVERDUE");
});

test("weekly recap computes compliance, verified totals, and top streaks", () => {
  const recap = computeWeeklyRecap([
    { status: "COMPLETE", method: "UANG_IC", quantity: 25000, memberName: "A", weeklyStreak: 3 },
    { status: "LATE", method: "MATERIAL", quantity: 200, memberName: "B", weeklyStreak: 5 },
    { status: "COMPLETE", method: "DAUN_KANABIS", quantity: 120, memberName: "C", weeklyStreak: 5 },
    { status: "REVIEW", method: "UANG_IC", quantity: 25000, memberName: "D", weeklyStreak: 0 },
    { status: "PENDING", method: null, quantity: 0, memberName: "E", weeklyStreak: 2 },
    { status: "INACTIVE", method: null, quantity: 0, memberName: "F", weeklyStreak: 9 },
  ]);
  assert.equal(recap.obligated, 5);
  assert.equal(recap.verified, 3);
  assert.equal(recap.compliancePercent, 60);
  assert.deepEqual(recap.totalsByMethod, {
    DAUN_KANABIS: 120,
    MATERIAL: 200,
    UANG_IC: 25000,
  });
  assert.equal(recap.pendingCount, 1);
  assert.equal(recap.reviewCount, 1);
  assert.deepEqual(recap.topStreaks, [
    { name: "B", streak: 5 },
    { name: "C", streak: 5 },
    { name: "A", streak: 3 },
    { name: "E", streak: 2 },
  ]);

  const empty = computeWeeklyRecap([]);
  assert.equal(empty.compliancePercent, 0);
  assert.equal(empty.obligated, 0);
});
