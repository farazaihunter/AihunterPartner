import { describe, expect, it } from "vitest";
import { checkSpam, contentFingerprint } from "@/lib/spam";
import { createPostSchema, updateProfileSchema, adminUserActionSchema } from "@/lib/validation";
import { checkRateLimit, MemoryRateLimitStore } from "@/lib/rate-limit";
import { parseAdminUsernames } from "@/lib/admins";

describe("spam and engagement-exchange detection", () => {
  it.each(["F4F anyone?", "follow for follow, drop your handle", "like 4 like", "RT for RT today", "Join my engagement pod", "follow back guaranteed", "buy followers cheap"])("blocks %s", (t) => {
    expect(checkSpam(t).ok).toBe(false);
  });
  it("blocks link spam, repeated characters and shouting", () => {
    expect(checkSpam("a https://a.com b https://b.com c https://c.com").ok).toBe(false);
    expect(checkSpam("woooooooooooooow").ok).toBe(false);
    expect(checkSpam("THIS IS THE BEST THREAD YOU WILL EVER READ TODAY").ok).toBe(false);
  });
  it("allows genuine posts and feedback", () => {
    expect(checkSpam("New thread on how I grew my newsletter. Feedback on the hook welcome!").ok).toBe(true);
    expect(checkSpam("Great breakdown. The second chart could use a source.").ok).toBe(true);
  });
  it("fingerprints ignore case, punctuation and links", () => {
    expect(contentFingerprint("Hello, World! https://x.com/a")).toBe(contentFingerprint("hello world"));
  });
});

describe("validation", () => {
  it("profile updates cannot carry verified metrics", () => {
    expect(updateProfileSchema.safeParse({ headline: "AI writer" }).success).toBe(true);
    for (const forbidden of [{ followersCount: 99_999 }, { avgViewsLast5: 1 }, { verificationStatus: "APPROVED" }, { role: "ADMIN" }, { groupId: 4 }]) {
      expect(updateProfileSchema.safeParse({ headline: "x", ...forbidden }).success).toBe(false);
    }
  });
  it("posts need a URL and text", () => {
    expect(createPostSchema.safeParse({ xUrl: "https://x.com/a/status/1", content: "hi" }).success).toBe(true);
    expect(createPostSchema.safeParse({ xUrl: "nope", content: "hi" }).success).toBe(false);
    expect(createPostSchema.safeParse({ xUrl: "https://x.com/a/status/1", content: "" }).success).toBe(false);
  });
  it("admin actions are a closed set", () => {
    expect(adminUserActionSchema.safeParse({ action: "approve", groupId: 2 }).success).toBe(true);
    expect(adminUserActionSchema.safeParse({ action: "make_admin" }).success).toBe(false);
    expect(adminUserActionSchema.safeParse({ action: "set_group", groupId: 5 }).success).toBe(false);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit inside the window, then blocks, then recovers", async () => {
    const store = new MemoryRateLimitStore();
    const rule = { limit: 3, windowMs: 60_000 };
    const t0 = new Date("2026-01-01T00:00:00Z");
    for (let i = 0; i < 3; i++) expect((await checkRateLimit(store, "k", rule, new Date(t0.getTime() + i))).allowed).toBe(true);
    const blocked = await checkRateLimit(store, "k", rule, new Date(t0.getTime() + 10));
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);
    expect((await checkRateLimit(store, "other", rule, t0)).allowed).toBe(true);
    expect((await checkRateLimit(store, "k", rule, new Date(t0.getTime() + 61_000))).allowed).toBe(true);
  });
});

describe("admin bootstrap list", () => {
  it("parses usernames case-insensitively and strips @", () => {
    expect([...parseAdminUsernames(" Alice, @bob ,,")]).toEqual(["alice", "bob"]);
    expect(parseAdminUsernames(undefined).size).toBe(0);
  });
});
