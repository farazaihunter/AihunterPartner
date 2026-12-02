// Minimal X API v2 client for verification.
// - With the member's OAuth 2.0 user token (scopes users.read tweet.read) at sign-in.
// - With the app-only X_BEARER_TOKEN for periodic re-verification and post metrics.
// Recent-post impression counts depend on the X API plan. When they cannot be read
// (403 plan limits, 429 rate limits, missing fields) the snapshot carries
// recentPosts = null and a reason, and eligibility routes the member to admin review.

import type { RecentPost, XSnapshot } from "./eligibility";

export const X_API_BASE = "https://api.x.com/2";

const USER_FIELDS = "created_at,public_metrics,protected,verified,profile_image_url,description";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type XApiErrorKind = "unauthorized" | "forbidden" | "rate_limited" | "not_found" | "network" | "bad_response";

export class XApiError extends Error {
  constructor(
    public kind: XApiErrorKind,
    public status: number | null,
    message: string,
  ) {
    super(message);
    this.name = "XApiError";
  }
}

type XUser = {
  id: string;
  username: string;
  name: string;
  created_at?: string;
  protected?: boolean;
  verified?: boolean;
  description?: string;
  profile_image_url?: string;
  public_metrics?: { followers_count?: number; following_count?: number; tweet_count?: number; listed_count?: number };
};

type XTweet = {
  id: string;
  created_at?: string;
  author_id?: string;
  public_metrics?: { impression_count?: number; like_count?: number; retweet_count?: number; reply_count?: number; quote_count?: number; bookmark_count?: number };
};

async function xGet<T>(path: string, token: string, fetchImpl: FetchLike): Promise<T> {
  let res: Response;
  try {
    res = await fetchImpl(`${X_API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch (e) {
    throw new XApiError("network", null, `X API unreachable: ${(e as Error).message}`);
  }
  if (res.status === 401) throw new XApiError("unauthorized", 401, "X API rejected the token");
  if (res.status === 403) throw new XApiError("forbidden", 403, "X API access not permitted on the current plan");
  if (res.status === 429) throw new XApiError("rate_limited", 429, "X API rate limit reached");
  if (res.status === 404) throw new XApiError("not_found", 404, "Not found on X");
  if (!res.ok) throw new XApiError("bad_response", res.status, `X API error ${res.status}`);
  const json = (await res.json()) as { data?: unknown; errors?: { detail?: string }[] };
  if (!json.data) {
    const detail = json.errors?.[0]?.detail ?? "empty response";
    throw new XApiError(/not.?found|could not find/i.test(detail) ? "not_found" : "bad_response", res.status, detail);
  }
  return json as T;
}

export function describeXError(e: unknown): string {
  if (e instanceof XApiError) {
    switch (e.kind) {
      case "forbidden":
        return "Post view counts are not available on the current X API plan";
      case "rate_limited":
        return "X API rate limit reached while reading post views";
      case "unauthorized":
        return "X authorization expired";
      case "network":
        return "X API was unreachable";
      default:
        return e.message;
    }
  }
  return "Unexpected error reading X data";
}

function userToSnapshot(u: XUser): Omit<XSnapshot, "recentPosts" | "metricsUnavailableReason"> {
  const pm = u.public_metrics ?? {};
  const created = u.created_at ? new Date(u.created_at) : null;
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  return {
    xUserId: u.id,
    username: u.username,
    displayName: u.name || u.username,
    avatarUrl: u.profile_image_url?.replace("_normal", "_200x200") ?? null,
    description: u.description ?? null,
    followersCount: num(pm.followers_count),
    followingCount: num(pm.following_count),
    tweetCount: num(pm.tweet_count),
    listedCount: num(pm.listed_count),
    accountCreatedAt: created && !Number.isNaN(created.getTime()) ? created : null,
    isProtected: typeof u.protected === "boolean" ? u.protected : null,
    isXVerified: typeof u.verified === "boolean" ? u.verified : null,
    defaultProfileImage: u.profile_image_url ? /default_profile/.test(u.profile_image_url) : null,
  };
}

export async function fetchRecentPosts(xUserId: string, token: string, fetchImpl: FetchLike = fetch): Promise<RecentPost[]> {
  const q = new URLSearchParams({ max_results: "5", exclude: "retweets,replies", "tweet.fields": "public_metrics,created_at" });
  try {
    const json = await xGet<{ data: XTweet[] }>(`/users/${encodeURIComponent(xUserId)}/tweets?${q}`, token, fetchImpl);
    return json.data.map((t) => ({
      id: t.id,
      createdAt: t.created_at ?? null,
      impressions: typeof t.public_metrics?.impression_count === "number" ? t.public_metrics.impression_count : null,
    }));
  } catch (e) {
    // An account with no original posts returns no `data`: treat as zero posts.
    if (e instanceof XApiError && e.kind === "bad_response" && /empty response/.test(e.message)) return [];
    throw e;
  }
}

async function withRecentPosts(base: Omit<XSnapshot, "recentPosts" | "metricsUnavailableReason">, token: string, fetchImpl: FetchLike): Promise<XSnapshot> {
  if (base.isProtected) return { ...base, recentPosts: null, metricsUnavailableReason: "Protected account" };
  try {
    const recentPosts = await fetchRecentPosts(base.xUserId, token, fetchImpl);
    return { ...base, recentPosts, metricsUnavailableReason: null };
  } catch (e) {
    if (e instanceof XApiError && e.kind === "unauthorized") throw e;
    return { ...base, recentPosts: null, metricsUnavailableReason: describeXError(e) };
  }
}

/** Sign-in path: the member's own OAuth token. */
export async function fetchSnapshotWithUserToken(accessToken: string, fetchImpl: FetchLike = fetch): Promise<XSnapshot> {
  const me = await xGet<{ data: XUser }>(`/users/me?user.fields=${USER_FIELDS}`, accessToken, fetchImpl);
  return withRecentPosts(userToSnapshot(me.data), accessToken, fetchImpl);
}

/** Re-verification path: app-only bearer token, looked up by the immutable X user id. */
export async function fetchSnapshotByUserId(xUserId: string, bearerToken: string, fetchImpl: FetchLike = fetch): Promise<XSnapshot> {
  const u = await xGet<{ data: XUser }>(`/users/${encodeURIComponent(xUserId)}?user.fields=${USER_FIELDS}`, bearerToken, fetchImpl);
  return withRecentPosts(userToSnapshot(u.data), bearerToken, fetchImpl);
}

export type PostMetrics = { impressions: number | null; likes: number | null; reposts: number | null; replies: number | null; authorId: string | null; fetchedAt: string };

/** Public metrics of a shared post (best effort; null when unavailable). */
export async function fetchPostMetrics(postId: string, bearerToken: string, fetchImpl: FetchLike = fetch): Promise<PostMetrics | null> {
  try {
    const json = await xGet<{ data: XTweet }>(`/tweets/${encodeURIComponent(postId)}?tweet.fields=public_metrics,author_id`, bearerToken, fetchImpl);
    const pm = json.data.public_metrics ?? {};
    const n = (v: unknown) => (typeof v === "number" ? v : null);
    return { impressions: n(pm.impression_count), likes: n(pm.like_count), reposts: n(pm.retweet_count), replies: n(pm.reply_count), authorId: json.data.author_id ?? null, fetchedAt: new Date().toISOString() };
  } catch {
    return null;
  }
}

/** Builds a snapshot from basic OAuth profile data when the full lookup failed. */
export function snapshotFromBasicProfile(p: { id: string; username: string; name?: string; image?: string | null }, reason: string): XSnapshot {
  return {
    xUserId: p.id,
    username: p.username,
    displayName: p.name || p.username,
    avatarUrl: p.image ?? null,
    description: null,
    followersCount: null,
    followingCount: null,
    tweetCount: null,
    listedCount: null,
    accountCreatedAt: null,
    isProtected: null,
    recentPosts: null,
    metricsUnavailableReason: reason,
  };
}
