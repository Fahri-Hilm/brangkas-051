import assert from "node:assert/strict";
import test from "node:test";
import {
  isPublicInventoryTx,
  isSensitivePublicCategory,
  toPublicInventoryItem,
} from "../src/lib/public-inventory";

const base = {
  id: "item-1",
  name: "Kevlar",
  currentQuantity: 12,
  unit: "unit",
  updatedAt: new Date("2026-12-13T00:00:00Z"),
};

test("AMMO and KEVLAR are sensitive public categories", () => {
  assert.equal(isSensitivePublicCategory("AMMO"), true);
  assert.equal(isSensitivePublicCategory("KEVLAR"), true);
  assert.equal(isSensitivePublicCategory("MATERIAL"), false);
  assert.equal(isSensitivePublicCategory("DAUN_KANABIS"), false);
});

test("public view redacts sensitive quantities but keeps identity", () => {
  const view = toPublicInventoryItem({ ...base, category: "KEVLAR" });
  assert.equal(view.currentQuantity, null);
  assert.equal(view.sensitive, true);
  assert.equal(view.name, "Kevlar");
});

test("public view keeps non-sensitive quantities", () => {
  const view = toPublicInventoryItem({
    ...base,
    name: "Material",
    category: "MATERIAL",
  });
  assert.equal(view.currentQuantity, 12);
  assert.equal(view.sensitive, false);
});

test("public movement history excludes sensitive items", () => {
  assert.equal(isPublicInventoryTx({ item: { category: "AMMO" } }), false);
  assert.equal(isPublicInventoryTx({ item: { category: "MATERIAL" } }), true);
});
