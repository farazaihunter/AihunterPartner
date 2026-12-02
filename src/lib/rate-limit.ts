// Sliding-window rate limiter. The store is pluggable: Postgres in the app (shared by all
// instances), in-memory in unit tests.

export interface RateLimitStore {
  /** Records a hit for `key` and returns the number of hits since `since` (including this one). */
  hit(key: string, since: Date, now: Date): Promise<number>;
}

export type RateLimitRule = { limit: number; windowMs: number };

export const RATE_LIMITS = {
  post: { limit: 5, windowMs: 60 * 60_000 },
  comment: { limit: 20, windowMs: 10 * 60_000 },
  discussion: { limit: 6, windowMs: 60 * 60_000 },
  report: { limit: 10, windowMs: 60 * 60_000 },
  profile: { limit: 30, windowMs: 60 * 60_000 },
  verification: { limit: 3, windowMs: 60 * 60_000 },
  admin: { limit: 300, windowMs: 10 * 60_000 },
} satisfies Record<string, RateLimitRule>;

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export async function checkRateLimit(store: RateLimitStore, key: string, rule: RateLimitRule, now: Date = new Date()): Promise<RateLimitResult> {
  const since = new Date(now.getTime() - rule.windowMs);
  const count = await store.hit(key, since, now);
  const allowed = count <= rule.limit;
  return { allowed, remaining: Math.max(0, rule.limit - count), retryAfterSeconds: allowed ? 0 : Math.ceil(rule.windowMs / 1000) };
}

export class MemoryRateLimitStore implements RateLimitStore {
  private hits = new Map<string, number[]>();
  async hit(key: string, since: Date, now: Date): Promise<number> {
    const list = (this.hits.get(key) ?? []).filter((t) => t > since.getTime());
    list.push(now.getTime());
    this.hits.set(key, list);
    return list.length;
  }
}
