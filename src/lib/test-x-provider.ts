// Fake X account data for the test-only sign-in (see src/lib/test-auth.ts for the guard).
import type { XSnapshot } from "./eligibility";

export type TestPersona = { username: string; followers: number; accountAgeDays: number; avgViews: number | null; isProtected: boolean };

export function buildTestSnapshot(p: TestPersona, now: Date = new Date()): XSnapshot {
  const username = p.username.toLowerCase();
  return {
    xUserId: `test-${username}`,
    username,
    displayName: username.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    avatarUrl: null,
    description: "Test account created by the fake X provider.",
    followersCount: p.followers,
    followingCount: Math.min(Math.round(p.followers * 0.1), 800),
    tweetCount: 1_250,
    listedCount: Math.max(5, Math.round(p.followers / 1_000)),
    accountCreatedAt: new Date(now.getTime() - p.accountAgeDays * 86_400_000),
    isProtected: p.isProtected,
    isXVerified: false,
    defaultProfileImage: false,
    recentPosts: p.avgViews == null || p.isProtected ? null : Array.from({ length: 5 }, (_, i) => ({ id: `${username}-${i}`, impressions: p.avgViews as number })),
    metricsUnavailableReason: p.avgViews == null ? "Post view counts are not available on the current X API plan" : null,
  };
}
