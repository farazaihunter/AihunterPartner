// Eligibility rules for joining the network. Pure functions: no I/O.
//
// 1. More than 4,000 followers
// 2. Account at least one year old
// 3. Average views of the latest 5 posts above 10,000
// 4. Public (not protected) account
// 5. Authenticity / anti-spam heuristics
//
// A failed hard rule (1-4) rejects. Any missing data or a suspicious authenticity signal
// sends the application to admin review (Pending). Nothing is ever auto-approved on
// incomplete data.

export const RULES = {
  minFollowersExclusive: 4_000,
  minAccountAgeDays: 365,
  minAvgViewsExclusive: 10_000,
  postsSampled: 5,
} as const;

export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CheckStatus = "pass" | "fail" | "unknown" | "review";
export type CheckKey = "followers" | "account_age" | "avg_views" | "public_account" | "authenticity";

export type CheckResult = { key: CheckKey; label: string; status: CheckStatus; detail: string };

export type RecentPost = { id: string; impressions: number | null; createdAt?: string | null };

/** What we know about an X account at verification time. `null` means "not available". */
export type XSnapshot = {
  xUserId: string;
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  description?: string | null;
  followersCount: number | null;
  followingCount: number | null;
  tweetCount: number | null;
  listedCount: number | null;
  accountCreatedAt: Date | null;
  isProtected: boolean | null;
  isXVerified?: boolean | null;
  defaultProfileImage?: boolean | null;
  recentPosts: RecentPost[] | null;
  /** Why recent post metrics could not be read (plan limit, rate limit, ...). */
  metricsUnavailableReason?: string | null;
};

export type EligibilityResult = {
  status: VerificationStatus;
  checks: CheckResult[];
  needsAdminReview: boolean;
  avgViewsLast5: number | null;
  sampledPosts: number;
  reason: string;
};

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function accountAgeDays(createdAt: Date, now: Date): number {
  return Math.floor((now.getTime() - createdAt.getTime()) / 86_400_000);
}

/** Calendar check: the account was created on or before the same date one year ago. */
export function isAtLeastOneYearOld(createdAt: Date, now: Date): boolean {
  const oneYearAgo = new Date(now);
  oneYearAgo.setUTCFullYear(oneYearAgo.getUTCFullYear() - 1);
  return createdAt.getTime() <= oneYearAgo.getTime();
}

export function averageViews(posts: RecentPost[] | null): { avg: number | null; sampled: number } {
  if (!posts) return { avg: null, sampled: 0 };
  const latest = posts.slice(0, RULES.postsSampled);
  if (latest.length < RULES.postsSampled) return { avg: null, sampled: latest.length };
  if (latest.some((p) => p.impressions == null || !Number.isFinite(p.impressions))) return { avg: null, sampled: latest.length };
  const total = latest.reduce((sum, p) => sum + (p.impressions as number), 0);
  return { avg: Math.round(total / latest.length), sampled: latest.length };
}

function checkFollowers(s: XSnapshot): CheckResult {
  const label = "More than 4,000 followers";
  if (s.followersCount == null) return { key: "followers", label, status: "unknown", detail: "Follower count unavailable" };
  return s.followersCount > RULES.minFollowersExclusive
    ? { key: "followers", label, status: "pass", detail: `${fmt(s.followersCount)} followers` }
    : { key: "followers", label, status: "fail", detail: `${fmt(s.followersCount)} followers (needs more than 4,000)` };
}

function checkAge(s: XSnapshot, now: Date): CheckResult {
  const label = "Account at least 1 year old";
  if (!s.accountCreatedAt || Number.isNaN(s.accountCreatedAt.getTime())) return { key: "account_age", label, status: "unknown", detail: "Account creation date unavailable" };
  const days = accountAgeDays(s.accountCreatedAt, now);
  return isAtLeastOneYearOld(s.accountCreatedAt, now)
    ? { key: "account_age", label, status: "pass", detail: `Account is ${fmt(days)} days old` }
    : { key: "account_age", label, status: "fail", detail: `Account is ${fmt(days)} days old (needs 1 year)` };
}

function checkViews(s: XSnapshot): { check: CheckResult; avg: number | null; sampled: number } {
  const label = "Average views of latest 5 posts above 10,000";
  if (s.recentPosts && s.recentPosts.length < RULES.postsSampled && s.tweetCount != null && s.tweetCount < RULES.postsSampled) {
    return { check: { key: "avg_views", label, status: "fail", detail: `Only ${s.recentPosts.length} posts published (needs 5)` }, avg: null, sampled: s.recentPosts.length };
  }
  const { avg, sampled } = averageViews(s.recentPosts);
  if (avg == null) {
    const why = s.metricsUnavailableReason || (s.recentPosts ? "View counts missing on recent posts" : "Recent post views unavailable");
    return { check: { key: "avg_views", label, status: "unknown", detail: `${why}; an admin will verify manually` }, avg: null, sampled };
  }
  return avg > RULES.minAvgViewsExclusive
    ? { check: { key: "avg_views", label, status: "pass", detail: `${fmt(avg)} average views` }, avg, sampled }
    : { check: { key: "avg_views", label, status: "fail", detail: `${fmt(avg)} average views (needs more than 10,000)` }, avg, sampled };
}

function checkPublic(s: XSnapshot): CheckResult {
  const label = "Public account";
  if (s.isProtected == null) return { key: "public_account", label, status: "unknown", detail: "Account visibility unavailable" };
  return s.isProtected
    ? { key: "public_account", label, status: "fail", detail: "Posts are protected (private account)" }
    : { key: "public_account", label, status: "pass", detail: "Posts are public" };
}

/** Anti-spam heuristics. Returns the list of red flags found (empty = looks authentic). */
export function authenticitySignals(s: XSnapshot, avgViews: number | null): string[] {
  const flags: string[] = [];
  const followers = s.followersCount;
  const following = s.followingCount;
  if (followers != null && following != null && followers > 0 && following / followers > 1.5) {
    flags.push("Follows far more accounts than follow it back (possible follow-back farming)");
  }
  if (followers != null && s.tweetCount != null && followers > 4_000 && s.tweetCount < 50) flags.push("Very few posts for the audience size");
  if (followers != null && avgViews != null && followers >= 20_000 && avgViews < followers * 0.02) {
    flags.push("Views are unusually low for the follower count (possible inactive or purchased followers)");
  }
  if (followers != null && avgViews != null && avgViews > followers * 200 && avgViews > 1_000_000) flags.push("Views are unusually high for the follower count");
  if (s.defaultProfileImage) flags.push("Default profile image");
  if (followers != null && s.listedCount != null && followers >= 30_000 && s.listedCount === 0) flags.push("Large audience but listed by nobody");
  return flags;
}

function checkAuthenticity(s: XSnapshot, avgViews: number | null): CheckResult {
  const label = "Authenticity and anti-spam checks";
  if (s.followersCount == null || s.followingCount == null || s.tweetCount == null) {
    return { key: "authenticity", label, status: "unknown", detail: "Not enough account data for authenticity checks" };
  }
  const flags = authenticitySignals(s, avgViews);
  return flags.length === 0
    ? { key: "authenticity", label, status: "pass", detail: "No spam or inauthenticity signals found" }
    : { key: "authenticity", label, status: "review", detail: flags.join("; ") };
}

export function evaluateEligibility(s: XSnapshot, now: Date = new Date()): EligibilityResult {
  const views = checkViews(s);
  const checks: CheckResult[] = [checkFollowers(s), checkAge(s, now), views.check, checkPublic(s), checkAuthenticity(s, views.avg)];
  const failed = checks.filter((c) => c.status === "fail");
  const open = checks.filter((c) => c.status === "unknown" || c.status === "review");

  let status: VerificationStatus;
  let reason: string;
  if (failed.length > 0) {
    status = "REJECTED";
    reason = `Does not meet: ${failed.map((c) => c.label.toLowerCase()).join(", ")}`;
  } else if (open.length > 0) {
    status = "PENDING";
    reason = `Admin review needed: ${open.map((c) => c.detail).join("; ")}`;
  } else {
    status = "APPROVED";
    reason = "All eligibility checks passed";
  }
  return { status, checks, needsAdminReview: status === "PENDING", avgViewsLast5: views.avg, sampledPosts: views.sampled, reason };
}

export type CurrentDecision = { status: VerificationStatus; decidedByAdmin: boolean };

/**
 * Combines a fresh automatic evaluation with the member's current state.
 * Admin decisions are sticky: missing data never undoes an admin approval, and an
 * admin rejection is never lifted automatically. A previously approved member who now
 * definitively fails goes back to Pending for an admin to look at (not straight to rejected).
 */
export function decideNextStatus(current: CurrentDecision | null, evaluated: VerificationStatus): VerificationStatus {
  if (!current) return evaluated;
  if (current.decidedByAdmin) {
    if (current.status === "REJECTED") return "REJECTED";
    if (current.status === "APPROVED") return evaluated === "REJECTED" ? "PENDING" : "APPROVED";
    return "PENDING";
  }
  if (current.status === "APPROVED" && evaluated === "REJECTED") return "PENDING";
  if (current.status === "APPROVED" && evaluated === "PENDING") return "APPROVED";
  return evaluated;
}
