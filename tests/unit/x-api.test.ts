import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "@/lib/eligibility";
import { fetchPostMetrics, fetchSnapshotByUserId, fetchSnapshotWithUserToken, XApiError, type FetchLike } from "@/lib/x-api";
import { parseXPostUrl } from "@/lib/x-url";

const me = {
  data: {
    id: "42",
    username: "Creator",
    name: "Creator Name",
    created_at: "2020-03-01T00:00:00.000Z",
    protected: false,
    verified: false,
    profile_image_url: "https://pbs.twimg.com/profile_images/1/a_normal.jpg",
    public_metrics: { followers_count: 25_000, following_count: 800, tweet_count: 4_000, listed_count: 120 },
  },
};
const tweets = { data: Array.from({ length: 5 }, (_, i) => ({ id: String(i), public_metrics: { impression_count: 30_000 + i } })) };

function fakeFetch(routes: Record<string, { status: number; body?: unknown }>): FetchLike & { calls: string[] } {
  const calls: string[] = [];
  const fn = (async (url: string, init?: RequestInit) => {
    calls.push(url);
    expect((init?.headers as Record<string, string>).Authorization).toMatch(/^Bearer /);
    const key = Object.keys(routes).find((k) => url.includes(k));
    const r = key ? routes[key] : { status: 404, body: {} };
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status });
  }) as FetchLike & { calls: string[] };
  fn.calls = calls;
  return fn;
}

describe("X API client", () => {
  it("builds a full snapshot from users/me and recent posts", async () => {
    const f = fakeFetch({ "/users/me": { status: 200, body: me }, "/users/42/tweets": { status: 200, body: tweets } });
    const s = await fetchSnapshotWithUserToken("tok", f);
    expect(s.followersCount).toBe(25_000);
    expect(s.isProtected).toBe(false);
    expect(s.accountCreatedAt?.toISOString()).toBe("2020-03-01T00:00:00.000Z");
    expect(s.recentPosts).toHaveLength(5);
    expect(s.avatarUrl).toContain("_200x200");
    expect(f.calls[0]).toContain("user.fields=created_at,public_metrics,protected");
    expect(f.calls[1]).toContain("tweet.fields=public_metrics");
    expect(evaluateEligibility(s).status).toBe("APPROVED");
  });

  it.each([403, 429])("routes to admin review when post views return %i", async (status) => {
    const f = fakeFetch({ "/users/me": { status: 200, body: me }, "/users/42/tweets": { status } });
    const s = await fetchSnapshotWithUserToken("tok", f);
    expect(s.recentPosts).toBeNull();
    expect(s.metricsUnavailableReason).toBeTruthy();
    const r = evaluateEligibility(s);
    expect(r.status).toBe("PENDING");
    expect(r.needsAdminReview).toBe(true);
  });

  it("treats missing impression_count as unavailable (Pending, not approved)", async () => {
    const noImpr = { data: tweets.data.map((t) => ({ id: t.id, public_metrics: { like_count: 5 } })) };
    const f = fakeFetch({ "/users/me": { status: 200, body: me }, "/users/42/tweets": { status: 200, body: noImpr } });
    expect(evaluateEligibility(await fetchSnapshotWithUserToken("tok", f)).status).toBe("PENDING");
  });

  it("throws a typed error when the token is rejected", async () => {
    await expect(fetchSnapshotWithUserToken("bad", fakeFetch({ "/users/me": { status: 401 } }))).rejects.toBeInstanceOf(XApiError);
  });

  it("re-verification looks members up by immutable id", async () => {
    const f = fakeFetch({ "/users/42?": { status: 200, body: me }, "/users/42/tweets": { status: 200, body: tweets } });
    expect((await fetchSnapshotByUserId("42", "bearer", f)).xUserId).toBe("42");
  });

  it("returns null post metrics on failure", async () => {
    expect(await fetchPostMetrics("1", "b", fakeFetch({ "/tweets/1": { status: 403 } }))).toBeNull();
    const ok = await fetchPostMetrics("1", "b", fakeFetch({ "/tweets/1": { status: 200, body: { data: { id: "1", author_id: "42", public_metrics: { impression_count: 9, like_count: 2 } } } } }));
    expect(ok).toMatchObject({ impressions: 9, likes: 2, authorId: "42" });
  });
});

describe("parseXPostUrl", () => {
  it.each([
    ["https://x.com/alice/status/1790000000000000001", "alice"],
    ["https://twitter.com/alice/status/1790000000000000001?s=20", "alice"],
    ["https://mobile.x.com/alice/status/1790000000000000001/photo/1", "alice"],
    ["https://x.com/i/web/status/1790000000000000001", null],
  ])("parses %s", (url, user) => {
    const p = parseXPostUrl(url)!;
    expect(p.postId).toBe("1790000000000000001");
    expect(p.username).toBe(user);
  });
  it.each(["https://evil.com/alice/status/1", "https://x.com/alice", "javascript:alert(1)", "https://x.com/alice/status/abc", "not a url"])("rejects %s", (url) => {
    expect(parseXPostUrl(url)).toBeNull();
  });
});
