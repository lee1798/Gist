import { RequestHandler, Request } from 'express';
import { HttpError } from './errors';

/** Counts hits per key inside a fixed time window. The clock is passed in so tests can control time. */
export class FixedWindowLimiter {
  private hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private limit: number,
    private windowMs: number,
    private now: () => number = Date.now,
  ) {}

  hit(key: string): { allowed: boolean; remaining: number; retryAfterSec: number } {
    const t = this.now();
    if (this.hits.size > 10_000) this.sweep(t);
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + this.windowMs };
      this.hits.set(key, entry);
    }
    entry.count++;
    return {
      allowed: entry.count <= this.limit,
      remaining: Math.max(0, this.limit - entry.count),
      retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - t) / 1000)),
    };
  }

  private sweep(t: number) {
    for (const [k, v] of this.hits) if (v.resetAt <= t) this.hits.delete(k);
  }
}

export function rateLimitMiddleware(limiter: FixedWindowLimiter, keyOf: (req: Request) => string, message: string): RequestHandler {
  return (req, res, next) => {
    const r = limiter.hit(keyOf(req));
    if (!r.allowed) {
      res.setHeader('Retry-After', String(r.retryAfterSec));
      return next(new HttpError(429, 'rate_limited', message));
    }
    next();
  };
}
