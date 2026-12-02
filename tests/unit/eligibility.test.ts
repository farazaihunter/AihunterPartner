import { describe, expect, it } from "vitest";
import { authenticitySignals, decideNextStatus, evaluateEligibility, isAtLeastOneYearOld, type XSnapshot } from "@/lib/eligibility";

const NOW = new Date("2026-11-26T12:00:00Z");

function snap(overrides: Partial<XSnapshot> = {}): XSnapshot {
  return {
    xUserId: "1",
    username: "creator",
    displayName: "Creator",
    followersCount: 15_000,
    followingCount: 900,
    tweetCount: 3_000,
    listedCount: 40,
    accountCreatedAt: new Date("2022-01-01T00:00:00Z"),
    isProtected: false,
    defaultProfileImage: false,
    recentPosts: Array.from({ length: 5 }, (_, i) => ({ id: String(i), impressions: 20_000 })),
    ...overrides,
  };
}

const check = (r: ReturnType<typeof evaluateEligibility>, key: string) => r.checks.find((c) => c.key === key)!;

describe("evaluateEligibility", () => {
  it("approves an account that passes all five checks", () => {
    const r = evaluateEligibility(snap(), NOW);
    expect(r.status).toBe("APPROVED");
    expect(r.needsAdminReview).toBe(false);
    expect(r.avgViewsLast5).toBe(20_000);
    expect(r.checks.map((c) => c.status)).toEqual(["pass", "pass", "pass", "pass", "pass"]);
  });

  describe("followers (> 4,000)", () => {
    it("rejects exactly 4,000", () => {
      const r = evaluateEligibility(snap({ followersCount: 4_000 }), NOW);
      expect(check(r, "followers").status).toBe("fail");
      expect(r.status).toBe("REJECTED");
    });
    it("accepts 4,001", () => {
      expect(check(evaluateEligibility(snap({ followersCount: 4_001, followingCount: 300 }), NOW), "followers").status).toBe("pass");
    });
  });

  describe("account age (>= 1 year)", () => {
    it("accepts an account exactly one year old", () => {
      expect(isAtLeastOneYearOld(new Date("2025-11-26T12:00:00Z"), NOW)).toBe(true);
      expect(check(evaluateEligibility(snap({ accountCreatedAt: new Date("2025-11-26T12:00:00Z") }), NOW), "account_age").status).toBe("pass");
    });
    it("rejects an account one day short of a year", () => {
      const r = evaluateEligibility(snap({ accountCreatedAt: new Date("2025-11-27T12:00:00Z") }), NOW);
      expect(check(r, "account_age").status).toBe("fail");
      expect(r.status).toBe("REJECTED");
    });
  });

  describe("average views of latest 5 posts (> 10,000)", () => {
    it("rejects an average of exactly 10,000", () => {
      const r = evaluateEligibility(snap({ recentPosts: Array.from({ length: 5 }, (_, i) => ({ id: String(i), impressions: 10_000 })) }), NOW);
      expect(check(r, "avg_views").status).toBe("fail");
      expect(r.status).toBe("REJECTED");
    });
    it("accepts an average of 10,001", () => {
      const r = evaluateEligibility(snap({ recentPosts: Array.from({ length: 5 }, (_, i) => ({ id: String(i), impressions: 10_001 })) }), NOW);
      expect(check(r, "avg_views").status).toBe("pass");
    });
    it("uses only the latest 5 posts", () => {
      const posts = [...Array.from({ length: 5 }, (_, i) => ({ id: String(i), impressions: 12_000 })), { id: "old", impressions: 0 }];
      expect(evaluateEligibility(snap({ recentPosts: posts }), NOW).avgViewsLast5).toBe(12_000);
    });
    it("rejects an account with fewer than 5 posts in total", () => {
      const r = evaluateEligibility(snap({ tweetCount: 3, recentPosts: [{ id: "1", impressions: 90_000 }] }), NOW);
      expect(check(r, "avg_views").status).toBe("fail");
    });
  });

  it("rejects protected accounts", () => {
    const r = evaluateEligibility(snap({ isProtected: true }), NOW);
    expect(check(r, "public_account").status).toBe("fail");
    expect(r.status).toBe("REJECTED");
  });

  describe("missing data never auto-approves", () => {
    it.each<[string, Partial<XSnapshot>]>([
      ["views unavailable (API plan)", { recentPosts: null, metricsUnavailableReason: "Post view counts are not available on the current X API plan" }],
      ["impressions missing on a post", { recentPosts: [...Array.from({ length: 4 }, (_, i) => ({ id: String(i), impressions: 50_000 })), { id: "x", impressions: null }] }],
      ["followers unknown", { followersCount: null }],
      ["creation date unknown", { accountCreatedAt: null }],
      ["visibility unknown", { isProtected: null }],
      ["authenticity data unknown", { followingCount: null }],
    ])("%s -> Pending with admin review", (_label, overrides) => {
      const r = evaluateEligibility(snap(overrides), NOW);
      expect(r.status).toBe("PENDING");
      expect(r.needsAdminReview).toBe(true);
    });

    it("explains unavailable views in the check detail", () => {
      const r = evaluateEligibility(snap({ recentPosts: null, metricsUnavailableReason: "X API rate limit reached while reading post views" }), NOW);
      expect(check(r, "avg_views").detail).toMatch(/rate limit/);
    });

    it("a definite failure still rejects even when other data is missing", () => {
      expect(evaluateEligibility(snap({ followersCount: 1_000, recentPosts: null }), NOW).status).toBe("REJECTED");
    });
  });

  describe("authenticity heuristics", () => {
    it("flags follow-back farming for review instead of approving", () => {
      const r = evaluateEligibility(snap({ followersCount: 6_000, followingCount: 12_000 }), NOW);
      expect(check(r, "authenticity").status).toBe("review");
      expect(r.status).toBe("PENDING");
    });
    it("flags very low views for a large audience", () => {
      expect(authenticitySignals(snap({ followersCount: 1_000_000, listedCount: 900 }), 11_000)).toEqual([expect.stringMatching(/unusually low/)]);
    });
    it("flags few posts and default avatars", () => {
      expect(authenticitySignals(snap({ tweetCount: 10, defaultProfileImage: true }), 20_000)).toHaveLength(2);
    });
    it("passes a normal account", () => {
      expect(authenticitySignals(snap(), 20_000)).toEqual([]);
    });
  });
});

describe("decideNextStatus", () => {
  it("uses the evaluation for new members", () => {
    expect(decideNextStatus(null, "APPROVED")).toBe("APPROVED");
    expect(decideNextStatus(null, "PENDING")).toBe("PENDING");
  });
  it("never undoes an admin approval because data is missing", () => {
    expect(decideNextStatus({ status: "APPROVED", decidedByAdmin: true }, "PENDING")).toBe("APPROVED");
  });
  it("sends an approved member who now fails back to admin review, not straight to rejected", () => {
    expect(decideNextStatus({ status: "APPROVED", decidedByAdmin: true }, "REJECTED")).toBe("PENDING");
    expect(decideNextStatus({ status: "APPROVED", decidedByAdmin: false }, "REJECTED")).toBe("PENDING");
  });
  it("keeps an admin rejection", () => {
    expect(decideNextStatus({ status: "REJECTED", decidedByAdmin: true }, "APPROVED")).toBe("REJECTED");
  });
  it("lets an automatically rejected account qualify later", () => {
    expect(decideNextStatus({ status: "REJECTED", decidedByAdmin: false }, "APPROVED")).toBe("APPROVED");
  });
});
