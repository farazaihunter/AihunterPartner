// Registration -> verification -> grouping -> re-verification -> admin decisions, against Postgres.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { buildTestSnapshot, type TestPersona } from "@/lib/test-x-provider";
import { applySnapshot, reverifyUser, runReverification } from "@/server/verification";
import { performUserAction } from "@/server/admin";
import { hasDb, resetDb } from "./helpers";

const persona = (o: Partial<TestPersona> = {}): TestPersona => ({ username: "alpha", followers: 15_000, accountAgeDays: 900, avgViews: 25_000, isProtected: false, ...o });

describe.skipIf(!hasDb)("verification pipeline (database)", () => {
  beforeEach(resetDb);
  afterAll(() => prisma.$disconnect());

  it("registers an eligible creator as Approved in the right group, with history and a notification", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    expect(u.verificationStatus).toBe("APPROVED");
    expect(u.groupId).toBe(2);
    const v = await prisma.xAccountVerification.findUniqueOrThrow({ where: { userId: u.id } });
    expect(v.followersCount).toBe(15_000);
    expect(v.avgViewsLast5).toBe(25_000);
    expect(await prisma.verificationHistory.count({ where: { userId: u.id, trigger: "REGISTRATION" } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: u.id, type: "VERIFICATION_APPROVED" } })).toBe(1);
  });

  it("puts a creator with unavailable views in Pending with no group", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona({ username: "pete", avgViews: null })), { source: "test" });
    expect(u.verificationStatus).toBe("PENDING");
    expect(u.groupId).toBeNull();
    expect((await prisma.xAccountVerification.findUniqueOrThrow({ where: { userId: u.id } })).needsAdminReview).toBe(true);
  });

  it("rejects an ineligible creator", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona({ username: "small", followers: 3_000 })), { source: "test" });
    expect(u.verificationStatus).toBe("REJECTED");
    expect(u.groupId).toBeNull();
  });

  it("protects against duplicate accounts: the same X account always maps to one member", async () => {
    const a = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    const b = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    expect(b.id).toBe(a.id);
    expect(await prisma.user.count()).toBe(1);
  });

  it("frees a recycled handle when a different X account claims it", async () => {
    const old = await applySnapshot({ ...buildTestSnapshot(persona()), xUserId: "old-id" }, { source: "test" });
    const fresh = await applySnapshot({ ...buildTestSnapshot(persona()), xUserId: "new-id" }, { source: "test" });
    expect(fresh.username).toBe("alpha");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: old.id } })).username).not.toBe("alpha");
  });

  it("re-verification moves a growing member to the next group", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    const out = await reverifyUser(u.id, { fetcher: async () => buildTestSnapshot(persona({ followers: 31_000 })) });
    expect(out).toMatchObject({ ok: true, status: "APPROVED", groupId: 3 });
    expect(await prisma.notification.count({ where: { userId: u.id, type: "GROUP_CHANGED" } })).toBe(1);
  });

  it("re-verification without a bearer token flags the member for admin review instead of failing", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    const out = await reverifyUser(u.id, { fetcher: null });
    expect(out.ok).toBe(false);
    expect((await prisma.xAccountVerification.findUniqueOrThrow({ where: { userId: u.id } })).needsAdminReview).toBe(true);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).verificationStatus).toBe("APPROVED");
  });

  it("the periodic job re-checks stale members", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    await prisma.user.update({ where: { id: u.id }, data: { lastVerifiedAt: new Date(Date.now() - 30 * 86_400_000) } });
    const res = await runReverification({ fetcher: async () => buildTestSnapshot(persona({ followers: 9_000 })) });
    expect(res).toMatchObject({ checked: 1, succeeded: 1 });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).groupId).toBe(1);
  });

  it("admin approval of a pending member assigns a group and survives later missing data", async () => {
    const admin = await applySnapshot(buildTestSnapshot(persona({ username: "boss" })), { source: "test" });
    const pete = await applySnapshot(buildTestSnapshot(persona({ username: "pete", followers: 50_000, avgViews: null })), { source: "test" });
    await performUserAction(admin, pete.id, { action: "approve" });
    let p = await prisma.user.findUniqueOrThrow({ where: { id: pete.id } });
    expect(p).toMatchObject({ verificationStatus: "APPROVED", groupId: 3, decidedByAdmin: true });
    await applySnapshot(buildTestSnapshot(persona({ username: "pete", followers: 50_000, avgViews: null })), { source: "test" });
    p = await prisma.user.findUniqueOrThrow({ where: { id: pete.id } });
    expect(p.verificationStatus).toBe("APPROVED");
    expect(await prisma.adminAction.count({ where: { type: "APPROVE", targetUserId: pete.id } })).toBe(1);
  });

  it("a manual group override is kept through re-verification until cleared", async () => {
    const admin = await applySnapshot(buildTestSnapshot(persona({ username: "boss" })), { source: "test" });
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    await performUserAction(admin, u.id, { action: "set_group", groupId: 4 });
    await reverifyUser(u.id, { fetcher: async () => buildTestSnapshot(persona({ followers: 12_000 })) });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).groupId).toBe(4);
    await performUserAction(admin, u.id, { action: "clear_group_override" });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).groupId).toBe(2);
  });

  it("an admin needs to choose a group when followers are unknown", async () => {
    const admin = await applySnapshot(buildTestSnapshot(persona({ username: "boss" })), { source: "test" });
    const u = await applySnapshot({ ...buildTestSnapshot(persona({ username: "nodata" })), followersCount: null }, { source: "test" });
    await expect(performUserAction(admin, u.id, { action: "approve" })).rejects.toThrow(/choose a group/);
    await performUserAction(admin, u.id, { action: "approve", groupId: 1 });
    expect((await prisma.user.findUniqueOrThrow({ where: { id: u.id } })).groupId).toBe(1);
  });

  it("bootstrap admins come from ADMIN_X_USERNAMES", async () => {
    process.env.ADMIN_X_USERNAMES = "Boss";
    const admin = await applySnapshot(buildTestSnapshot(persona({ username: "boss" })), { source: "test" });
    const member = await applySnapshot(buildTestSnapshot(persona({ username: "member" })), { source: "test" });
    delete process.env.ADMIN_X_USERNAMES;
    expect(admin.role).toBe("ADMIN");
    expect(member.role).toBe("MEMBER");
  });

  it("deleting a member removes their data", async () => {
    const u = await applySnapshot(buildTestSnapshot(persona()), { source: "test" });
    await prisma.post.create({ data: { authorId: u.id, xUrl: "https://x.com/alpha/status/1", xPostId: "1", content: "hello", groupId: 2 } });
    await prisma.user.delete({ where: { id: u.id } });
    expect(await prisma.post.count()).toBe(0);
    expect(await prisma.xAccountVerification.count()).toBe(0);
    expect(await prisma.verificationHistory.count()).toBe(0);
  });
});
