import { describe, expect, it } from "vitest";
import { canAccessAdmin, canAccessCommunity, canRemoveContent, canViewGroup, canViewProfile, type AccessUser } from "@/lib/access";

const user = (o: Partial<AccessUser> = {}): AccessUser => ({ id: "u1", role: "MEMBER", status: "ACTIVE", verificationStatus: "APPROVED", groupId: 2, ...o });

describe("community access", () => {
  it("approved active members get in", () => expect(canAccessCommunity(user())).toBe(true));
  it.each(["PENDING", "REJECTED"] as const)("%s members are kept out", (s) => expect(canAccessCommunity(user({ verificationStatus: s }))).toBe(false));
  it("suspended members are kept out", () => expect(canAccessCommunity(user({ status: "SUSPENDED" }))).toBe(false));
  it("admins get in even without approval", () => expect(canAccessCommunity(user({ role: "ADMIN", verificationStatus: "PENDING", groupId: null }))).toBe(true));
  it("anonymous visitors are kept out", () => expect(canAccessCommunity(null)).toBe(false));
});

describe("group communities", () => {
  it("members see only their own group", () => {
    const m = user({ groupId: 2 });
    expect(canViewGroup(m, 2)).toBe(true);
    for (const g of [1, 3, 4]) expect(canViewGroup(m, g)).toBe(false);
  });
  it("admins see every group", () => {
    const a = user({ role: "ADMIN", groupId: null });
    for (const g of [1, 2, 3, 4]) expect(canViewGroup(a, g)).toBe(true);
  });
  it("pending members see no group even with a stale group id", () => {
    expect(canViewGroup(user({ verificationStatus: "PENDING", groupId: 2 }), 2)).toBe(false);
  });
  it("suspended admins lose admin access", () => {
    expect(canViewGroup(user({ role: "ADMIN", status: "SUSPENDED" }), 1)).toBe(false);
    expect(canAccessAdmin(user({ role: "ADMIN", status: "SUSPENDED" }))).toBe(false);
  });
});

describe("admin and moderation", () => {
  it("only admins open the admin dashboard", () => {
    expect(canAccessAdmin(user())).toBe(false);
    expect(canAccessAdmin(user({ role: "ADMIN" }))).toBe(true);
  });
  it("authors and admins can remove content, others cannot", () => {
    expect(canRemoveContent(user({ id: "a" }), "a")).toBe(true);
    expect(canRemoveContent(user({ id: "b" }), "a")).toBe(false);
    expect(canRemoveContent(user({ id: "b", role: "ADMIN" }), "a")).toBe(true);
  });
  it("hidden members are not visible to other members, but are to admins", () => {
    const target = { ...user({ id: "t" }), showInDirectory: false };
    expect(canViewProfile(user({ id: "v" }), target)).toBe(false);
    expect(canViewProfile(user({ id: "v", role: "ADMIN" }), target)).toBe(true);
    expect(canViewProfile(user({ id: "t" }), target)).toBe(true);
  });
});
