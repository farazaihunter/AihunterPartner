// Membership bands by verified follower count. Members are placed automatically and
// re-grouped on each re-verification unless an admin has set a manual override.

export type GroupDefinition = {
  id: 1 | 2 | 3 | 4;
  slug: string;
  name: string;
  minFollowers: number;
  maxFollowers: number | null;
  description: string;
  guidelines: string;
};

export const MIN_ELIGIBLE_FOLLOWERS = 4_001;

const COMMON_GUIDELINES = [
  "Share genuinely useful posts and feedback. Quality over volume.",
  "No engagement exchanges: no follow-for-follow, like-for-like, repost trains or reciprocity demands.",
  "Feedback is voluntary. Never pressure members to like, repost, bookmark or follow.",
  "Be respectful. Harassment, hate speech and spam are removed and can lead to suspension.",
  "Use the report button for anything that breaks these rules; moderators review every report.",
].join("\n");

export const GROUPS: readonly GroupDefinition[] = [
  { id: 1, slug: "emerging", name: "Emerging Creators", minFollowers: 4_001, maxFollowers: 10_000, description: "Creators with 4,001 to 10,000 followers building consistent momentum.", guidelines: COMMON_GUIDELINES },
  { id: 2, slug: "growing", name: "Growing Creators", minFollowers: 10_001, maxFollowers: 30_000, description: "Creators with 10,001 to 30,000 followers scaling their reach.", guidelines: COMMON_GUIDELINES },
  { id: 3, slug: "established", name: "Established Creators", minFollowers: 30_001, maxFollowers: 80_000, description: "Creators with 30,001 to 80,000 followers and a proven audience.", guidelines: COMMON_GUIDELINES },
  { id: 4, slug: "influential", name: "Influential Creators", minFollowers: 80_001, maxFollowers: null, description: "Creators with more than 80,000 followers shaping conversations.", guidelines: COMMON_GUIDELINES },
] as const;

/** Returns the group id for a follower count, or null when below the eligibility floor. */
export function groupIdForFollowers(followers: number | null | undefined): GroupDefinition["id"] | null {
  if (followers == null || !Number.isFinite(followers)) return null;
  for (const g of GROUPS) {
    if (followers >= g.minFollowers && (g.maxFollowers === null || followers <= g.maxFollowers)) return g.id;
  }
  return null;
}

export function getGroup(id: number | null | undefined): GroupDefinition | null {
  return GROUPS.find((g) => g.id === id) ?? null;
}

export function getGroupBySlug(slug: string): GroupDefinition | null {
  return GROUPS.find((g) => g.slug === slug) ?? null;
}

export function groupRangeLabel(g: GroupDefinition): string {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return g.maxFollowers === null ? `${fmt(g.minFollowers)}+ followers` : `${fmt(g.minFollowers)} – ${fmt(g.maxFollowers)} followers`;
}

/**
 * Which group an approved member belongs in. Non-approved members have no group.
 * A manual admin override pins the current group; otherwise the verified follower count
 * decides, falling back to the current group when the count is unavailable.
 */
export function resolveGroupId(input: {
  status: "PENDING" | "APPROVED" | "REJECTED";
  groupOverride: boolean;
  currentGroupId: number | null;
  followers: number | null;
}): number | null {
  if (input.status !== "APPROVED") return null;
  if (input.groupOverride && input.currentGroupId) return input.currentGroupId;
  return groupIdForFollowers(input.followers) ?? input.currentGroupId;
}
