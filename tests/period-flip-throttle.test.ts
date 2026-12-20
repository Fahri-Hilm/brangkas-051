import assert from "node:assert/strict";
import test from "node:test";

import {
  PERIOD_FLIP_CHECK_INTERVAL_MS,
  claimPeriodFlipAttempt,
  resetPeriodFlipThrottleForTests,
  shouldAttemptPeriodFlip,
} from "../src/lib/period-flip-throttle";

test("first portal visit attempts the period flip", () => {
  assert.equal(shouldAttemptPeriodFlip(1_000, null), true);
});

test("visits inside the interval skip the flip", () => {
  const last = 1_000_000;
  assert.equal(shouldAttemptPeriodFlip(last + 1, last), false);
  assert.equal(
    shouldAttemptPeriodFlip(last + PERIOD_FLIP_CHECK_INTERVAL_MS - 1, last),
    false
  );
});

test("visit at or after the interval attempts again", () => {
  const last = 1_000_000;
  assert.equal(
    shouldAttemptPeriodFlip(last + PERIOD_FLIP_CHECK_INTERVAL_MS, last),
    true
  );
});

test("claiming records the attempt so concurrent visits do not repeat it", () => {
  resetPeriodFlipThrottleForTests();
  const now = 5_000_000;
  assert.equal(claimPeriodFlipAttempt(now), true);
  assert.equal(claimPeriodFlipAttempt(now + 1), false);
  assert.equal(
    claimPeriodFlipAttempt(now + PERIOD_FLIP_CHECK_INTERVAL_MS),
    true
  );
  resetPeriodFlipThrottleForTests();
});
