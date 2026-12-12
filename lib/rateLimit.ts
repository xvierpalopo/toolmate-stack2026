/**
 * Lightweight zero-dependency in-memory rate limiter for API abuse & brute-force protection.
 */

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_BUCKETS = 2000;
const buckets = new Map<string, RateLimitBucket>();

function pruneExpiredBuckets(now: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [k, entry] of buckets.entries()) {
    if (entry.resetAt <= now) {
      buckets.delete(k);
    }
  }
  while (buckets.size >= MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey === undefined) break;
    buckets.delete(oldestKey);
  }
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const firstHop = xff.split(",")[0]?.trim();
    if (firstHop) return firstHop.slice(0, 128);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 128);
  return "local";
}

export function checkRateLimit(
  key: string,
  limit: number
): RateLimitResult {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (existing) buckets.delete(key);
    return { allowed: true, remaining: limit, retryAfterSeconds: 0 };
  }
  if (existing.count >= limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return {
    allowed: true,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: 0,
  };
}

export function recordRateLimitHit(key: string, windowMs: number): number {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return 1;
  }
  existing.count += 1;
  return existing.count;
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const check = checkRateLimit(key, limit);
  if (!check.allowed) {
    return check;
  }
  const nextCount = recordRateLimitHit(key, windowMs);
  return {
    allowed: true,
    remaining: Math.max(0, limit - nextCount),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

export function clearRateLimitsForTest(): void {
  buckets.clear();
}

export function buildRateLimitResponse(
  retryAfterSeconds: number,
  message = "Too many requests right now. Please wait a moment and try again."
): Response {
  return Response.json(
    {
      ok: false,
      error: message,
      code: "RATE_LIMITED",
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, retryAfterSeconds)),
      },
    }
  );
}
