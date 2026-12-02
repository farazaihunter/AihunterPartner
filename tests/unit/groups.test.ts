import { describe, expect, it } from "vitest";
import { GROUPS, getGroupBySlug, groupIdForFollowers, resolveGroupId } from "@/lib/groups";

describe("group bands", () => {
  it.each([
    [4_000, null],
    [4_001, 1],
    [10_000, 1],
    [10_001, 2],
    [30_000, 2],
    [30_001, 3],
    [80_000, 3],
    [80_001, 4],
    [5_000_000, 4],
  ])("%i followers -> group %s", (followers, expected) => {
    expect(groupIdForFollowers(followers)).toBe(expected);
  });

  it("returns null for missing or invalid counts", () => {
    expect(groupIdForFollowers(null)).toBeNull();
    expect(groupIdForFollowers(undefined)).toBeNull();
    expect(groupIdForFollowers(Number.NaN)).toBeNull();
    expect(groupIdForFollowers(0)).toBeNull();
  });

  it("defines four contiguous, non-overlapping bands", () => {
    expect(GROUPS.map((g) => g.name)).toEqual(["Emerging Creators", "Growing Creators", "Established Creators", "Influential Creators"]);
    for (let i = 1; i < GROUPS.length; i++) expect(GROUPS[i].minFollowers).toBe((GROUPS[i - 1].maxFollowers as number) + 1);
    expect(GROUPS[3].maxFollowers).toBeNull();
    expect(getGroupBySlug("growing")?.id).toBe(2);
  });
});

describe("resolveGroupId", () => {
  it("assigns no group unless approved", () => {
    expect(resolveGroupId({ status: "PENDING", groupOverride: false, currentGroupId: null, followers: 20_000 })).toBeNull();
    expect(resolveGroupId({ status: "REJECTED", groupOverride: true, currentGroupId: 2, followers: 20_000 })).toBeNull();
  });
  it("re-groups approved members from verified followers", () => {
    expect(resolveGroupId({ status: "APPROVED", groupOverride: false, currentGroupId: 1, followers: 45_000 })).toBe(3);
  });
  it("keeps a manual admin override", () => {
    expect(resolveGroupId({ status: "APPROVED", groupOverride: true, currentGroupId: 1, followers: 45_000 })).toBe(1);
  });
  it("keeps the current group when followers are unknown", () => {
    expect(resolveGroupId({ status: "APPROVED", groupOverride: false, currentGroupId: 2, followers: null })).toBe(2);
  });
});
