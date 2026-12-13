import assert from "node:assert/strict";
import test from "node:test";
import {
  formatOgNumber,
  shapeOgProfile,
  truncateOgText,
} from "../src/lib/og-profile";

test("truncateOgText collapses whitespace and truncates with ellipsis", () => {
  assert.equal(truncateOgText("  John   Doe  ", 32), "John Doe");
  assert.equal(truncateOgText("abcdefghij", 5), "abcd…");
  assert.equal(truncateOgText("abc", 5), "abc");
  assert.equal(truncateOgText(null, 5), "");
  assert.equal(truncateOgText(undefined, 5), "");
});

test("formatOgNumber groups thousands id-ID and clamps bad values", () => {
  assert.equal(formatOgNumber(1250), "1.250");
  assert.equal(formatOgNumber(0), "0");
  assert.equal(formatOgNumber(-50), "0");
  assert.equal(formatOgNumber(null), "0");
  assert.equal(formatOgNumber(Number.NaN), "0");
});

test("shapeOgProfile builds public-safe title and description", () => {
  const og = shapeOgProfile({
    rpNickname: "Raka",
    rankName: "Ketua",
    totalXp: 12500,
    weeklyStreak: 8,
    status: "ACTIVE",
  });
  assert.equal(og.nickname, "Raka");
  assert.equal(og.rankName, "Ketua");
  assert.equal(og.xpLabel, "12.500 XP");
  assert.equal(og.streakLabel, "8 minggu");
  assert.equal(og.statusLabel, "Aktif");
  assert.equal(og.title, "Raka — BRANGKAS 051");
  assert.match(og.description, /Rank Ketua/);
  assert.match(og.description, /12\.500 XP/);
});

test("shapeOgProfile falls back gracefully for missing member", () => {
  for (const input of [null, undefined, {}]) {
    const og = shapeOgProfile(input);
    assert.equal(og.nickname, "Member 051");
    assert.equal(og.rankName, "Prospek");
    assert.equal(og.xpLabel, "0 XP");
    assert.equal(og.streakLabel, "0 minggu");
    assert.ok(og.title.length > 0);
    assert.ok(og.description.length > 0);
  }
});

test("shapeOgProfile bounds very long nickname and rank", () => {
  const og = shapeOgProfile({
    rpNickname: "X".repeat(200),
    rankName: "Y".repeat(200),
    totalXp: 1,
    weeklyStreak: 1,
    status: "INACTIVE",
  });
  assert.ok(og.nickname.length <= 32);
  assert.ok(og.rankName.length <= 28);
  assert.ok(og.title.length <= 70);
  assert.ok(og.description.length <= 180);
  assert.equal(og.statusLabel, "Nonaktif");
});
