import "server-only";

/**
 * Minimal in-memory fixed-window rate limiter, keyed by client IP.
 *
 * NOTE (v1 scope): in-memory state only protects a single server instance and
 * resets on restart. It is a first line of defense against casual abuse of the
 * paid Google/OpenAI endpoints, which are public in v1 (no auth). For
 * production/serverless, swap this for a shared store (e.g. Upstash Redis) and
 * consider bot protection + per-user quotas. See the security flags in the
 * project docs.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the window resets (only meaningful when `ok` is false). */
  retryAfter: number;
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function rateLimit(
  key: string,
  options: { limit: number; windowMs: number },
): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return { ok: true, retryAfter: 0 };
  }

  if (bucket.count < options.limit) {
    bucket.count += 1;
    return { ok: true, retryAfter: 0 };
  }

  return { ok: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
}

/** Occasionally clear expired buckets so the map doesn't grow unbounded. */
function sweep(): void {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now >= bucket.resetAt) buckets.delete(key);
  }
}

// Best-effort periodic cleanup (no-op in short-lived serverless invocations).
if (typeof setInterval !== "undefined") {
  const timer = setInterval(sweep, 60_000);
  // Don't keep the process alive just for cleanup.
  (timer as unknown as { unref?: () => void }).unref?.();
}
