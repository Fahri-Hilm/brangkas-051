/**
 * Throttle for triggering the weekly period flip from public pages.
 *
 * The portal is public and can be hit often, so it must not run the
 * (idempotent but transactional) ensureCurrentPeriod on every visit.
 * One attempt per interval per server process is enough: the first
 * portal visit after the Friday flip materializes the new period and
 * applies member credit, later visits in the interval skip the work.
 * Member/dashboard routes still call ensureCurrentPeriod directly.
 */
export const PERIOD_FLIP_CHECK_INTERVAL_MS = 15 * 60 * 1000;

let lastAttemptAtMs: number | null = null;

export function shouldAttemptPeriodFlip(
  nowMs: number,
  lastAttempt: number | null = lastAttemptAtMs,
  intervalMs: number = PERIOD_FLIP_CHECK_INTERVAL_MS
): boolean {
  if (lastAttempt === null) return true;
  return nowMs - lastAttempt >= intervalMs;
}

/**
 * Records an attempt and reports whether the caller should run the flip.
 * The attempt is recorded even if the flip later fails, so a database
 * outage cannot turn every portal visit into a retry storm; the next
 * interval (or any member/dashboard visit) retries.
 */
export function claimPeriodFlipAttempt(nowMs: number = Date.now()): boolean {
  if (!shouldAttemptPeriodFlip(nowMs)) return false;
  lastAttemptAtMs = nowMs;
  return true;
}

/** Test-only: forget the last attempt. */
export function resetPeriodFlipThrottleForTests(): void {
  lastAttemptAtMs = null;
}
