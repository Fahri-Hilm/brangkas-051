/**
 * Tiny in-memory fixed-window rate limiter.
 *
 * Limitation: state lives in one process, so on a multi-dyno/serverless
 * deployment each instance counts separately and limits reset on restart.
 * It is a basic abuse guardrail for public endpoints, not a shared quota —
 * a multi-instance deployment still needs a shared limiter (same caveat as
 * the login limiter in lib/auth.ts).
 */
export function createRateLimiter(options: {
  max: number;
  windowMs: number;
  maxTrackedKeys?: number;
}) {
  const { max, windowMs } = options;
  const maxTrackedKeys = options.maxTrackedKeys ?? 10_000;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return function check(
    key: string,
    now: number = Date.now()
  ): { allowed: boolean; retryAfterSeconds?: number } {
    if (buckets.size >= maxTrackedKeys) {
      for (const [trackedKey, entry] of buckets) {
        if (now > entry.resetAt) buckets.delete(trackedKey);
      }
    }

    const entry = buckets.get(key);
    if (!entry || now > entry.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true };
    }
    if (entry.count >= max) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      };
    }
    entry.count += 1;
    return { allowed: true };
  };
}
