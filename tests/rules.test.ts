import assert from "node:assert/strict";
import test from "node:test";

import {
  getJakartaWeekBounds,
  validateContributionAmount,
} from "../src/lib/rules";

test("Jakarta contribution week runs Friday 00:00 through Thursday 23:59 WIB", () => {
  const sunday = getJakartaWeekBounds(new Date("2026-12-13T05:00:00.000Z"));

  assert.equal(sunday.startAt.toISOString(), "2026-12-10T17:00:00.000Z");
  assert.equal(sunday.endAt.toISOString(), "2026-12-17T16:59:59.999Z");
  assert.match(sunday.label, /11\/12\/2026 – 17\/12\/2026 WIB/);

  const thursdayLastMinute = getJakartaWeekBounds(
    new Date("2026-12-17T16:59:59.999Z")
  );
  assert.equal(thursdayLastMinute.weekKey, sunday.weekKey);

  const nextFriday = getJakartaWeekBounds(
    new Date("2026-12-17T17:00:00.000Z")
  );
  assert.notEqual(nextFriday.weekKey, sunday.weekKey);
  assert.equal(nextFriday.startAt.toISOString(), "2026-12-17T17:00:00.000Z");
  assert.equal(nextFriday.endAt.toISOString(), "2026-12-24T16:59:59.999Z");
});

test("contribution amounts enforce quota minimum, no upper cap", () => {
  assert.equal(validateContributionAmount("DAUN_KANABIS", 99).valid, false);
  assert.equal(validateContributionAmount("DAUN_KANABIS", 100).valid, true);
  assert.equal(validateContributionAmount("DAUN_KANABIS", 500).valid, true);

  // Material quota is 200/week: 150 is not lunas, 250 is.
  assert.equal(validateContributionAmount("MATERIAL", 150).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 199).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 200).valid, true);
  assert.equal(validateContributionAmount("MATERIAL", 250).valid, true);
  assert.equal(validateContributionAmount("MATERIAL", 5000).valid, true);

  assert.equal(validateContributionAmount("UANG_IC", 24999).valid, false);
  assert.equal(validateContributionAmount("UANG_IC", 25000).valid, true);
  assert.equal(validateContributionAmount("UANG_IC", 100000).valid, true);

  assert.equal(validateContributionAmount("MATERIAL", 200.5).valid, false);
  assert.equal(validateContributionAmount("MATERIAL", 0).valid, false);
});
