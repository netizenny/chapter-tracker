export type RateLimitResult = { ok: true } | { ok: false; retryAfterSec: number };

const SWEEP_THRESHOLD = 500;

/**
 * In-memory sliding-window rate limiter keyed by an identifier (e.g. user ID).
 * Suitable for single-instance deployments (Render free tier).
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();

  function sweep(cutoff: number) {
    for (const [k, times] of hits) {
      const kept = times.filter((t) => t > cutoff);
      if (kept.length === 0) hits.delete(k);
      else hits.set(k, kept);
    }
  }

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const cutoff = now - windowMs;
      if (hits.size > SWEEP_THRESHOLD) sweep(cutoff);

      const recent = (hits.get(key) ?? []).filter((t) => t > cutoff);
      if (recent.length >= limit) {
        hits.set(key, recent);
        const oldest = recent[0];
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { ok: false, retryAfterSec };
      }
      recent.push(now);
      hits.set(key, recent);
      return { ok: true };
    },
  };
}
