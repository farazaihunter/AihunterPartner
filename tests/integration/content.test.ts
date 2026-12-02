// Feed, discussions, reports and moderation against Postgres (service layer used by the API routes).
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { buildTestSnapshot } from "@/lib/test-x-provider";
import { applySnapshot } from "@/server/verification";
import { createComment, createDiscussion, createPost, createReport } from "@/server/content";
import { resolveReport } from "@/server/admin";
import { getCreators, getFeed } from "@/server/queries";
import { hasDb, resetDb } from "./helpers";

async function member(username: string, followers: number, admin = false) {
  if (admin) process.env.ADMIN_X_USERNAMES = username;
  const u = await applySnapshot(buildTestSnapshot({ username, followers, accountAgeDays: 800, avgViews: 30_000, isProtected: false }), { source: "test" });
  delete process.env.ADMIN_X_USERNAMES;
  return prisma.user.findUniqueOrThrow({ where: { id: u.id }, include: { group: true, verification: true } });
}

describe.skipIf(!hasDb)("community content (database)", () => {
  beforeEach(resetDb);
  afterAll(() => prisma.$disconnect());

  it("shares a post into the feed with group and filters by group, category and username", async () => {
    const alice = await member("alice", 15_000);
    const bob = await member("bob", 50_000);
    await createPost(alice, { xUrl: "https://x.com/alice/status/111", content: "Thread on AI agents", category: "AI_TECH" });
    await createPost(bob, { xUrl: "https://x.com/bob/status/222", content: "Marketing lessons", category: "MARKETING" });
    expect((await getFeed({})).items).toHaveLength(2);
    expect((await getFeed({ group: 2 })).items.map((p) => p.author.username)).toEqual(["alice"]);
    expect((await getFeed({ category: "MARKETING" })).items.map((p) => p.author.username)).toEqual(["bob"]);
    expect((await getFeed({ q: "@BOB" })).items).toHaveLength(1);
  });

  it("rejects other people's posts, engagement bait and duplicates", async () => {
    const alice = await member("alice", 15_000);
    await expect(createPost(alice, { xUrl: "https://x.com/bob/status/1", content: "nice", category: "GENERAL" })).rejects.toThrow(/own posts/);
    await expect(createPost(alice, { xUrl: "https://x.com/alice/status/1", content: "Like for like, follow back!", category: "GENERAL" })).rejects.toThrow(/Engagement exchanges/);
    await createPost(alice, { xUrl: "https://x.com/alice/status/2", content: "My best thread this month", category: "GENERAL" });
    await expect(createPost(alice, { xUrl: "https://x.com/alice/status/2", content: "Different text here", category: "GENERAL" })).rejects.toThrow(/already shared/);
    await expect(createPost(alice, { xUrl: "https://x.com/alice/status/3", content: "My best thread this month", category: "GENERAL" })).rejects.toThrow(/already posted/);
  });

  it("keeps group discussions inside the group", async () => {
    const alice = await member("alice", 15_000); // group 2
    const carol = await member("carol", 6_000); // group 1
    const d = await createDiscussion(alice, { groupId: 2, kind: "INTRODUCTION", title: "Hi all", body: "I write about AI." });
    await expect(createDiscussion(carol, { groupId: 2, kind: "DISCUSSION", title: "Let me in", body: "hello" })).rejects.toThrow(/own group/);
    await expect(createComment(carol, { discussionId: d.id, body: "hey" })).rejects.toThrow(/own group/);
  });

  it("comments notify the post author", async () => {
    const alice = await member("alice", 15_000);
    const bob = await member("bob", 50_000);
    const p = await createPost(alice, { xUrl: "https://x.com/alice/status/9", content: "Feedback welcome on this hook", category: "GENERAL" });
    await createComment(bob, { postId: p.id, body: "Strong hook, maybe shorten line two." });
    expect(await prisma.notification.count({ where: { userId: alice.id, type: "COMMENT_ON_POST" } })).toBe(1);
  });

  it("reported content is removed by an admin and disappears from the feed", async () => {
    const alice = await member("alice", 15_000);
    const bob = await member("bob", 50_000);
    const admin = await member("boss", 90_000, true);
    const p = await createPost(alice, { xUrl: "https://x.com/alice/status/5", content: "Totally normal post", category: "GENERAL" });
    const r = await createReport(bob, { targetType: "POST", targetId: p.id, reason: "spam" });
    await expect(createReport(alice, { targetType: "POST", targetId: p.id, reason: "spam" })).rejects.toThrow(/your own/);
    await resolveReport(admin, r.id, "resolve_remove");
    expect((await getFeed({})).items).toHaveLength(0);
    expect((await prisma.report.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("RESOLVED");
    expect(await prisma.adminAction.count({ where: { type: "REMOVE_POST" } })).toBe(1);
  });

  it("the directory honours privacy settings and search", async () => {
    const alice = await member("alice", 15_000);
    const bob = await member("bob", 50_000);
    await prisma.user.update({ where: { id: bob.id }, data: { showInDirectory: false } });
    expect((await getCreators({ viewerId: alice.id })).map((c) => c.username)).toEqual(["alice"]);
    expect((await getCreators({ viewerId: alice.id, includeHidden: true })).map((c) => c.username).sort()).toEqual(["alice", "bob"]);
    expect((await getCreators({ viewerId: alice.id, includeHidden: true, q: "bo" })).map((c) => c.username)).toEqual(["bob"]);
  });
});
