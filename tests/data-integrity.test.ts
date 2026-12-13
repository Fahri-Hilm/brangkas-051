import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  contributionFinancialIdempotencyKey,
  contributionInventoryIdempotencyKey,
  contributionInventoryTarget,
  expectedFinancialReversal,
  reconcileFinancial,
  reconcileInventory,
  reconcileXp,
  selectAutoRank,
  shouldResetStreak,
  validateRankThresholds,
} from "../src/lib/data-integrity";

test("contribution methods map to one explicit inventory item", () => {
  assert.deepEqual(contributionInventoryTarget("DAUN_KANABIS"), {
    itemName: "Daun Ganja",
    category: "DAUN_KANABIS",
  });
  assert.deepEqual(contributionInventoryTarget("MATERIAL"), {
    itemName: "Material",
    category: "MATERIAL",
  });
  assert.equal(contributionInventoryTarget("UANG_IC"), null);

  assert.deepEqual(
    contributionInventoryTarget("MATERIAL", {
      contribution_item_material: "Olahan Metal",
    }),
    { itemName: "Olahan Metal", category: "MATERIAL" }
  );
});

test("contribution ledger keys are stable and unique per contribution", () => {
  assert.equal(
    contributionInventoryIdempotencyKey("contribution-1"),
    "contrib:contribution-1"
  );
  assert.equal(
    contributionFinancialIdempotencyKey("contribution-1"),
    "contrib:contribution-1:financial"
  );
});

test("streak resets only for non-qualifying closed-period outcomes", () => {
  assert.equal(shouldResetStreak("COMPLETE", false), false);
  assert.equal(shouldResetStreak("LATE", true), false);
  assert.equal(shouldResetStreak("LATE", false), true);
  assert.equal(shouldResetStreak("PENDING", true), true);
  assert.equal(shouldResetStreak("REVIEW", true), true);
  assert.equal(shouldResetStreak(null, true), true);
});

test("partial rank thresholds never auto-demote members", () => {
  const partial = [
    { id: "prospek", order: 1, name: "Prospek", minXp: 0 },
    { id: "junior", order: 2, name: "Junior", minXp: null },
    { id: "senior", order: 3, name: "Senior", minXp: null },
  ];

  assert.equal(selectAutoRank(500, partial), null);
  assert.match(validateRankThresholds(partial) ?? "", /all ranks/i);

  const complete = [
    { id: "prospek", order: 1, name: "Prospek", minXp: 0 },
    { id: "junior", order: 2, name: "Junior", minXp: 400 },
    { id: "senior", order: 3, name: "Senior", minXp: 1000 },
  ];

  assert.equal(validateRankThresholds(complete), null);
  assert.equal(selectAutoRank(500, complete)?.name, "Junior");
  assert.equal(
    validateRankThresholds(complete.map((rank) => ({ ...rank, minXp: null }))),
    null
  );
});

test("financial reversal must exactly cancel the original ledger effect", () => {
  assert.deepEqual(
    expectedFinancialReversal({ txType: "INCOMING", amount: 25000 }),
    { txType: "OUTGOING", amount: 25000 }
  );
  assert.deepEqual(
    expectedFinancialReversal({ txType: "OUTGOING", amount: 7000 }),
    { txType: "INCOMING", amount: 7000 }
  );
  assert.deepEqual(
    expectedFinancialReversal({ txType: "ADJUSTMENT", amount: -3000 }),
    { txType: "ADJUSTMENT", amount: 3000 }
  );
});

test("reconciliation compares stored totals with ledger totals", () => {
  assert.deepEqual(
    reconcileInventory(
      [
        { id: "a", name: "Material", currentQuantity: 90 },
        { id: "b", name: "Ammo", currentQuantity: 10 },
      ],
      [
        { itemId: "a", txType: "IN", quantity: 100 },
        { itemId: "a", txType: "OUT", quantity: 15 },
        { itemId: "a", txType: "ADJUSTMENT", quantity: 5 },
        { itemId: "b", txType: "IN", quantity: 12 },
      ]
    ),
    [
      {
        itemId: "a",
        name: "Material",
        storedQuantity: 90,
        ledgerQuantity: 90,
        difference: 0,
      },
      {
        itemId: "b",
        name: "Ammo",
        storedQuantity: 10,
        ledgerQuantity: 12,
        difference: -2,
      },
    ]
  );

  assert.deepEqual(
    reconcileFinancial([
      { txType: "INCOMING", amount: 25000, verificationStatus: "VERIFIED" },
      { txType: "OUTGOING", amount: 7000, verificationStatus: "VERIFIED" },
      { txType: "ADJUSTMENT", amount: -1000, verificationStatus: "VERIFIED" },
      { txType: "INCOMING", amount: 99999, verificationStatus: "PENDING" },
    ]),
    { verifiedBalance: 17000, verifiedCount: 3, pendingCount: 1 }
  );

  assert.deepEqual(
    reconcileXp(
      [{ id: "m1", rpNickname: "Member_One", totalXp: 150 }],
      [
        { memberId: "m1", amount: 100 },
        { memberId: "m1", amount: 50 },
      ]
    ),
    [
      {
        memberId: "m1",
        rpNickname: "Member_One",
        storedXp: 150,
        ledgerXp: 150,
        difference: 0,
      },
    ]
  );
});

test("approval and financial schema enforce idempotency in the database", () => {
  const schema = readFileSync("prisma/schema.prisma", "utf8");
  const verify = readFileSync(
    "src/app/api/contributions/[id]/verify/route.ts",
    "utf8"
  );

  assert.match(schema, /idempotencyKey\s+String\?\s+@unique/);
  assert.match(schema, /reversalOfId\s+String\?\s+@unique\s+@db\.Uuid/);
  assert.match(verify, /updateMany\(\{\s*where:\s*\{\s*id,\s*status:\s*\{\s*in:\s*\["PENDING",\s*"REVIEW"\]/);
  assert.doesNotMatch(verify, /inventoryItem\.findFirst/);
});
