import "server-only";

/**
 * Sliding-window rate limiter held in memory.
 *
 * Good enough for the signed-in preview on a single instance. It is NOT shared
 * between server instances, so the public widget (Phase 4) needs a shared store
 * (Redis or similar) before it relies on this for abuse protection.
 */
const hits = new Map<string, number[]>();
let lastSweep = 0;

export interface RateLimitResult {
  ok: boolean;
  /** Milliseconds until another request would be allowed. */
  retryAfterMs: number;
}

export function rateLimit(
  key: string,
  { limit, windowMs }: { limit: number; windowMs: number },
  now = Date.now(),
): RateLimitResult {
  const windowStart = now - windowMs;
  const recent = (hits.get(key) ?? []).filter((t) => t > windowStart);

  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfterMs: Math.max(0, recent[0] + windowMs - now) };
  }
  recent.push(now);
  hits.set(key, recent);

  // occasional cleanup so the map cannot grow without bound
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, v] of hits) {
      if (v.every((t) => t <= windowStart)) hits.delete(k);
    }
  }
  return { ok: true, retryAfterMs: 0 };
}

/** Test helper. */
export function resetRateLimits() {
  hits.clear();
  lastSweep = 0;
}
