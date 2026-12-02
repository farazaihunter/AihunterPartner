import { prisma } from "@/lib/db";
import { checkRateLimit, RATE_LIMITS, type RateLimitStore } from "@/lib/rate-limit";
import { ApiError } from "./errors";

export const prismaRateLimitStore: RateLimitStore = {
  async hit(key, since, now) {
    await prisma.rateLimitHit.create({ data: { key, createdAt: now } });
    const count = await prisma.rateLimitHit.count({ where: { key, createdAt: { gt: since } } });
    // Opportunistic cleanup of old rows (1% of calls).
    if (Math.random() < 0.01) await prisma.rateLimitHit.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3600_000) } } });
    return count;
  },
};

export async function enforceRateLimit(userId: string, name: keyof typeof RATE_LIMITS): Promise<void> {
  const result = await checkRateLimit(prismaRateLimitStore, `${name}:${userId}`, RATE_LIMITS[name]);
  if (!result.allowed) throw new ApiError(429, "You're doing that too often. Please try again later.", { retryAfterSeconds: result.retryAfterSeconds });
}
