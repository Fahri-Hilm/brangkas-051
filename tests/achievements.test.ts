import assert from "node:assert/strict";
import test from "node:test";

import { deriveAchievements } from "../src/lib/achievements";

function byId(badges: ReturnType<typeof deriveAchievements>, id: string) {
  const badge = badges.find((b) => b.id === id);
  assert.ok(badge, `badge ${id} should exist`);
  return badge;
}

test("streak badges unlock at 4/8/12/18 current streak weeks", () => {
  const at3 = deriveAchievements({ weeklyStreak: 3, verifiedCount: 0 });
  assert.equal(byId(at3, "streak-4").unlocked, false);
  assert.equal(byId(at3, "streak-4").progressPct, 75);
  assert.equal(byId(at3, "streak-4").progressLabel, "3/4 minggu");

  const at12 = deriveAchievements({ weeklyStreak: 12, verifiedCount: 0 });
  assert.equal(byId(at12, "streak-4").unlocked, true);
  assert.equal(byId(at12, "streak-8").unlocked, true);
  assert.equal(byId(at12, "streak-12").unlocked, true);
  assert.equal(byId(at12, "streak-18").unlocked, false);
  // Progress clamps at the target once passed.
  assert.equal(byId(at12, "streak-4").progressCurrent, 4);
  assert.equal(byId(at12, "streak-4").progressPct, 100);

  const at20 = deriveAchievements({ weeklyStreak: 20, verifiedCount: 0 });
  assert.equal(byId(at20, "streak-18").unlocked, true);
});

test("verified-count milestones unlock from all-time verified count", () => {
  const none = deriveAchievements({ weeklyStreak: 0, verifiedCount: 0 });
  assert.equal(byId(none, "verified-1").unlocked, false);

  const some = deriveAchievements({ weeklyStreak: 0, verifiedCount: 26 });
  assert.equal(byId(some, "verified-1").unlocked, true);
  assert.equal(byId(some, "verified-4").unlocked, true);
  assert.equal(byId(some, "verified-12").unlocked, true);
  assert.equal(byId(some, "verified-26").unlocked, true);
  assert.equal(byId(some, "verified-52").unlocked, false);
  assert.equal(byId(some, "verified-52").progressLabel, "26/52 setoran");
});

test("top contributor badges follow caller flags, default locked", () => {
  const plain = deriveAchievements({ weeklyStreak: 0, verifiedCount: 5 });
  assert.equal(byId(plain, "top-current-period").unlocked, false);
  assert.equal(byId(plain, "top-previous-period").unlocked, false);

  const top = deriveAchievements({
    weeklyStreak: 0,
    verifiedCount: 5,
    isTopContributorCurrentPeriod: true,
    isTopContributorPreviousPeriod: false,
  });
  assert.equal(byId(top, "top-current-period").unlocked, true);
  assert.equal(byId(top, "top-current-period").progressPct, 100);
  assert.equal(byId(top, "top-previous-period").unlocked, false);
});

test("no-late badge is omitted when late data is unknown", () => {
  const omitted = deriveAchievements({ weeklyStreak: 9, verifiedCount: 9 });
  assert.equal(
    omitted.some((b) => b.id === "no-late"),
    false
  );

  const nullLate = deriveAchievements({
    weeklyStreak: 9,
    verifiedCount: 9,
    lateVerifiedCount: null,
  });
  assert.equal(
    nullLate.some((b) => b.id === "no-late"),
    false
  );
});

test("no-late badge needs 4 verified on-time and zero late", () => {
  const early = deriveAchievements({
    weeklyStreak: 2,
    verifiedCount: 2,
    lateVerifiedCount: 0,
  });
  assert.equal(byId(early, "no-late").unlocked, false);
  assert.equal(byId(early, "no-late").progressLabel, "2/4 tepat waktu");

  const clean = deriveAchievements({
    weeklyStreak: 6,
    verifiedCount: 6,
    lateVerifiedCount: 0,
  });
  assert.equal(byId(clean, "no-late").unlocked, true);
  assert.equal(byId(clean, "no-late").progressPct, 100);

  const late = deriveAchievements({
    weeklyStreak: 6,
    verifiedCount: 6,
    lateVerifiedCount: 1,
  });
  assert.equal(byId(late, "no-late").unlocked, false);
  assert.equal(byId(late, "no-late").progressPct, 0);
  assert.equal(byId(late, "no-late").progressLabel, "1 kali terlambat");
});

test("invalid counts are sanitized and no reward fields are invented", () => {
  const badges = deriveAchievements({
    weeklyStreak: -3,
    verifiedCount: Number.NaN,
    lateVerifiedCount: -1,
  });
  assert.equal(byId(badges, "streak-4").progressCurrent, 0);
  assert.equal(byId(badges, "verified-1").progressCurrent, 0);
  assert.equal(byId(badges, "no-late").unlocked, false);

  const floored = deriveAchievements({ weeklyStreak: 4.9, verifiedCount: 1.5 });
  assert.equal(byId(floored, "streak-4").unlocked, true);
  assert.equal(byId(floored, "verified-4").progressCurrent, 1);

  for (const badge of badges) {
    assert.equal("xpReward" in badge, false);
    assert.equal("fine" in badge, false);
    assert.ok(badge.progressPct >= 0 && badge.progressPct <= 100);
  }
});
