export interface RateLimitConsumeResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAtMs: number;
}

export class SlidingWindowRateLimiter {
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: { maxAttempts: number; windowMs: number }) {
    this.maxAttempts = Math.max(1, Math.floor(options.maxAttempts));
    this.windowMs = Math.max(1000, Math.floor(options.windowMs));
  }

  private pruneExpired(key: string, nowMs: number): number[] {
    const cutoff = nowMs - this.windowMs;
    const raw = this.buckets.get(key) ?? [];
    const active = raw.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.buckets.delete(key);
    } else if (active.length !== raw.length) {
      this.buckets.set(key, active);
    }
    // Periodically sweep completely stale keys to bound memory growth
    if (this.buckets.size > 500) {
      for (const [k, arr] of this.buckets.entries()) {
        const filtered = arr.filter((ts) => ts > cutoff);
        if (filtered.length === 0) {
          this.buckets.delete(k);
        }
      }
    }
    return active;
  }

  peek(key: string, nowMs = Date.now()): RateLimitConsumeResult {
    const active = this.pruneExpired(key, nowMs);
    if (active.length >= this.maxAttempts) {
      const oldest = active[0] ?? nowMs;
      const resetAtMs = oldest + this.windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds,
        resetAtMs,
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, this.maxAttempts - active.length),
      retryAfterSeconds: 0,
      resetAtMs: (active[0] ?? nowMs) + this.windowMs,
    };
  }

  consume(key: string, nowMs = Date.now()): RateLimitConsumeResult {
    const status = this.peek(key, nowMs);
    if (!status.allowed) {
      return status;
    }
    const current = this.buckets.get(key) ?? [];
    current.push(nowMs);
    this.buckets.set(key, current);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxAttempts - current.length),
      retryAfterSeconds: 0,
      resetAtMs: (current[0] ?? nowMs) + this.windowMs,
    };
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}

export function extractClientIp(req: {
  ip?: string;
  headers?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}): string {
  const fwdHeader = req.headers?.['x-forwarded-for'];
  const fwdFirst = Array.isArray(fwdHeader)
    ? fwdHeader[0]
    : typeof fwdHeader === 'string'
    ? fwdHeader.split(',')[0]
    : '';
  const candidate = (fwdFirst || req.ip || req.socket?.remoteAddress || 'unknown').trim();
  // Strip IPv6-mapped IPv4 prefix ::ffff:
  return candidate.replace(/^::ffff:/i, '') || 'unknown';
}

export function formatRetryWaitIndonesian(retryAfterSeconds: number): string {
  const secs = Math.max(1, Math.ceil(retryAfterSeconds));
  if (secs < 60) {
    return `${secs} detik`;
  }
  const mins = Math.ceil(secs / 60);
  return `${mins} menit`;
}
