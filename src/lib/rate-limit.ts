// ==========================================
// In-Memory Token Bucket / Sliding Rate Limiter
// ==========================================

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const cache = new Map<string, RateLimitRecord>();

/**
 * Checks whether an action from a key exceeds the rate limit
 * @param key Unique identifier (e.g. IP or customerId + action)
 * @param limit Max allowed attempts in the window
 * @param windowMs Time window in milliseconds
 * @returns { allowed: boolean, remaining: number, resetInMs: number }
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  const record = cache.get(key);

  if (!record || record.resetAt <= now) {
    cache.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, resetInMs: windowMs };
  }

  if (record.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetInMs: Math.max(0, record.resetAt - now),
    };
  }

  record.count += 1;
  return {
    allowed: true,
    remaining: limit - record.count,
    resetInMs: Math.max(0, record.resetAt - now),
  };
}

// Cleanup expired keys periodically without keeping the process alive
if (typeof setInterval !== 'undefined') {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of cache.entries()) {
      if (v.resetAt <= now) {
        cache.delete(k);
      }
    }
  }, 60000);
  if (timer && typeof timer.unref === 'function') {
    timer.unref();
  }
}
