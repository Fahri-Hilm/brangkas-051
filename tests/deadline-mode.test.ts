import assert from "node:assert/strict";
import test from "node:test";

import {
  DEADLINE_H24_MS,
  DEADLINE_H6_MS,
  classifyDeadlineMs,
  countdownParts,
  getDeadlineMode,
} from "../src/lib/deadline-mode";

// Kamis 17/12/2026 23:59:59.999 WIB == 16:59:59.999Z (WIB = UTC+7).
const DEADLINE = new Date("2026-12-17T16:59:59.999Z");
const HOUR = 60 * 60 * 1000;

test("derived deadline is Kamis 23:59:59.999 Asia/Jakarta of the current week", () => {
  // Minggu 13/12/2026 12:00 WIB.
  const info = getDeadlineMode(new Date("2026-12-13T05:00:00.000Z"));
  assert.equal(info.deadlineAt.toISOString(), DEADLINE.toISOString());
  assert.equal(info.periodStartAt?.toISOString(), "2026-12-10T17:00:00.000Z");
  assert.match(info.periodLabel ?? "", /11\/12\/2026 – 17\/12\/2026 WIB/);
  assert.equal(info.mode, "normal");
  assert.equal(info.isTutupBukuWindow, false);
});

test("Jumat 00:00 WIB opens a fresh normal period (no stale overdue)", () => {
  // Jumat 18/12/2026 00:00:00 WIB == 17/12 17:00:00Z, just past deadline.
  const info = getDeadlineMode(new Date("2026-12-17T17:00:00.000Z"));
  assert.equal(info.deadlineAt.toISOString(), "2026-12-24T16:59:59.999Z");
  assert.equal(info.mode, "normal");
});

test("h24 boundary: exactly 24h before Kamis deadline enters tutup buku", () => {
  const atBoundary = getDeadlineMode(
    new Date(DEADLINE.getTime() - DEADLINE_H24_MS),
    DEADLINE
  );
  assert.equal(atBoundary.mode, "h24");
  assert.equal(atBoundary.isTutupBukuWindow, true);

  const justBefore = getDeadlineMode(
    new Date(DEADLINE.getTime() - DEADLINE_H24_MS - 1),
    DEADLINE
  );
  assert.equal(justBefore.mode, "normal");
});

test("h6 boundary: exactly 6h before deadline is final push", () => {
  const atBoundary = getDeadlineMode(
    new Date(DEADLINE.getTime() - DEADLINE_H6_MS),
    DEADLINE
  );
  assert.equal(atBoundary.mode, "h6");

  const justBefore = getDeadlineMode(
    new Date(DEADLINE.getTime() - DEADLINE_H6_MS - 1),
    DEADLINE
  );
  assert.equal(justBefore.mode, "h24");
});

test("Kamis evening WIB is h6, Rabu evening WIB is h24", () => {
  // Kamis 17/12 20:00 WIB == 13:00Z (~4h left).
  assert.equal(
    getDeadlineMode(new Date("2026-12-17T13:00:00.000Z"), DEADLINE).mode,
    "h6"
  );
  // Rabu 16/12 20:00 WIB == 13:00Z (~28h left -> still normal),
  // Kamis 17/12 06:00 WIB == 16/12 23:00Z (~18h left -> h24).
  assert.equal(
    getDeadlineMode(new Date("2026-12-16T13:00:00.000Z"), DEADLINE).mode,
    "normal"
  );
  assert.equal(
    getDeadlineMode(new Date("2026-12-16T23:00:00.000Z"), DEADLINE).mode,
    "h24"
  );
});

test("at/after explicit deadline is overdue-recap with elapsed time", () => {
  const atDeadline = getDeadlineMode(DEADLINE, DEADLINE);
  assert.equal(atDeadline.mode, "overdue-recap");
  assert.equal(atDeadline.isTutupBukuWindow, false);
  assert.equal(atDeadline.msRemaining, 0);
  assert.deepEqual(atDeadline.countdown, {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const twoHoursLate = getDeadlineMode(
    new Date(DEADLINE.getTime() + 2 * HOUR),
    DEADLINE
  );
  assert.equal(twoHoursLate.mode, "overdue-recap");
  assert.equal(twoHoursLate.msOverdue, 2 * HOUR);
  assert.equal(twoHoursLate.msRemaining, -2 * HOUR);
});

test("countdown parts split days/hours/minutes/seconds and clamp negatives", () => {
  assert.deepEqual(countdownParts(26 * HOUR + 61_000), {
    days: 1,
    hours: 2,
    minutes: 1,
    seconds: 1,
  });
  assert.deepEqual(countdownParts(-5), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  const info = getDeadlineMode(
    new Date(DEADLINE.getTime() - (5 * HOUR + 30 * 60 * 1000)),
    DEADLINE
  );
  assert.equal(info.mode, "h6");
  assert.deepEqual(info.countdown, {
    days: 0,
    hours: 5,
    minutes: 30,
    seconds: 0,
  });
});

test("classifyDeadlineMs rejects non-finite input, invalid dates throw", () => {
  assert.equal(classifyDeadlineMs(DEADLINE_H24_MS + 1), "normal");
  assert.throws(() => classifyDeadlineMs(Number.NaN), RangeError);
  assert.throws(() => getDeadlineMode(new Date("bukan-tanggal")), RangeError);
  assert.throws(
    () => getDeadlineMode(new Date(), new Date("bukan-tanggal")),
    RangeError
  );
});
