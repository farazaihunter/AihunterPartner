// Verification pipeline: turns an X snapshot into a stored, auditable decision.
import type { Prisma, User, VerificationTrigger } from "@prisma/client";
import { prisma } from "@/lib/db";
import { decideNextStatus, evaluateEligibility, type XSnapshot } from "@/lib/eligibility";
import { getGroup, resolveGroupId } from "@/lib/groups";
import { isBootstrapAdmin } from "@/lib/admins";
import { fetchSnapshotByUserId, describeXError } from "@/lib/x-api";
import { notify } from "./notifications";

export type SnapshotSource = "x_oauth" | "x_bearer" | "test" | "admin";

const json = (v: unknown) => v as Prisma.InputJsonValue;

/**
 * Creates or updates the member for this X account and records the verification.
 * Duplicate protection: members are keyed by the immutable X user id.
 */
export async function applySnapshot(
  snapshot: XSnapshot,
  opts: { source: SnapshotSource; trigger?: VerificationTrigger; actorId?: string | null; now?: Date },
): Promise<User> {
  const now = opts.now ?? new Date();
  const evaluated = evaluateEligibility(snapshot, now);
  const username = snapshot.username.toLowerCase();

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { xUserId: snapshot.xUserId } });

    // X handles can be recycled: free the handle if a different X account held it before.
    const handleHolder = await tx.user.findUnique({ where: { username } });
    if (handleHolder && handleHolder.xUserId !== snapshot.xUserId) {
      await tx.user.update({ where: { id: handleHolder.id }, data: { username: `${username}~${handleHolder.xUserId}`.slice(0, 60) } });
    }

    const trigger: VerificationTrigger = opts.trigger ?? (existing ? "SIGN_IN" : "REGISTRATION");
    const nextStatus = decideNextStatus(existing ? { status: existing.verificationStatus, decidedByAdmin: existing.decidedByAdmin } : null, evaluated.status);
    const nextGroupId = resolveGroupId({ status: nextStatus, groupOverride: existing?.groupOverride ?? false, currentGroupId: existing?.groupId ?? null, followers: snapshot.followersCount });
    const makeAdmin = isBootstrapAdmin(username);

    const profileData = {
      username,
      displayName: snapshot.displayName.slice(0, 80),
      avatarUrl: snapshot.avatarUrl ?? existing?.avatarUrl ?? null,
      xBio: snapshot.description ?? existing?.xBio ?? null,
    };

    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: { ...profileData, verificationStatus: nextStatus, groupId: nextGroupId, lastVerifiedAt: now, ...(makeAdmin ? { role: "ADMIN" as const } : {}) },
        })
      : await tx.user.create({
          data: { ...profileData, xUserId: snapshot.xUserId, verificationStatus: nextStatus, groupId: nextGroupId, lastVerifiedAt: now, role: makeAdmin ? "ADMIN" : "MEMBER" },
        });

    const reason = nextStatus === evaluated.status ? evaluated.reason : `${evaluated.reason} (kept ${nextStatus.toLowerCase()} pending admin decision)`;
    const verificationData = {
      followersCount: snapshot.followersCount,
      followingCount: snapshot.followingCount,
      tweetCount: snapshot.tweetCount,
      listedCount: snapshot.listedCount,
      accountCreatedAt: snapshot.accountCreatedAt,
      isProtected: snapshot.isProtected,
      isXVerified: snapshot.isXVerified ?? null,
      avgViewsLast5: evaluated.avgViewsLast5,
      sampledPosts: evaluated.sampledPosts,
      checks: json(evaluated.checks),
      status: nextStatus,
      reason,
      needsAdminReview: nextStatus === "PENDING",
      source: opts.source,
      checkedAt: now,
    };
    await tx.xAccountVerification.upsert({ where: { userId: user.id }, create: { userId: user.id, ...verificationData }, update: verificationData });

    await tx.verificationHistory.create({
      data: {
        userId: user.id,
        actorId: opts.actorId ?? null,
        trigger,
        status: nextStatus,
        previousStatus: existing?.verificationStatus ?? null,
        groupId: nextGroupId,
        previousGroup: existing?.groupId ?? null,
        followersCount: snapshot.followersCount,
        avgViewsLast5: evaluated.avgViewsLast5,
        checks: json(evaluated.checks),
        reason,
        createdAt: now,
      },
    });

    const statusChanged = !existing || existing.verificationStatus !== nextStatus;
    if (statusChanged) {
      if (nextStatus === "APPROVED") {
        const g = getGroup(nextGroupId);
        await notify(user.id, "VERIFICATION_APPROVED", "You're verified", `Welcome to ${g?.name ?? "the network"}. Your group community is now open.`, "/dashboard", tx);
      } else if (nextStatus === "PENDING") {
        await notify(user.id, "VERIFICATION_PENDING", "Verification under review", "Some data could not be confirmed automatically. An admin will review your application.", "/dashboard", tx);
      } else {
        await notify(user.id, "VERIFICATION_REJECTED", "Not eligible yet", reason, "/dashboard", tx);
      }
    } else if (nextStatus === "APPROVED" && existing && existing.groupId !== nextGroupId && nextGroupId) {
      const g = getGroup(nextGroupId);
      await notify(user.id, "GROUP_CHANGED", "Your group changed", `Based on your latest verified followers you are now in ${g?.name}.`, "/group", tx);
    }
    return user;
  });
}

export type SnapshotFetcher = (xUserId: string) => Promise<XSnapshot>;

export function defaultSnapshotFetcher(): SnapshotFetcher | null {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) return null;
  return (xUserId) => fetchSnapshotByUserId(xUserId, token);
}

export type ReverifyOutcome = { userId: string; ok: boolean; status?: string; groupId?: number | null; error?: string };

/** Re-checks one member against X and re-groups them. */
export async function reverifyUser(userId: string, opts: { actorId?: string | null; fetcher?: SnapshotFetcher | null } = {}): Promise<ReverifyOutcome> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return { userId, ok: false, error: "User not found" };
  const fetcher = opts.fetcher === undefined ? defaultSnapshotFetcher() : opts.fetcher;
  if (!fetcher) {
    await prisma.xAccountVerification.updateMany({ where: { userId }, data: { needsAdminReview: true, reason: "Re-verification needs X_BEARER_TOKEN; review manually" } });
    return { userId, ok: false, error: "X_BEARER_TOKEN is not configured; member flagged for admin review" };
  }
  try {
    const snapshot = await fetcher(user.xUserId);
    const updated = await applySnapshot(snapshot, { source: "x_bearer", trigger: "REVERIFICATION", actorId: opts.actorId ?? null });
    return { userId, ok: true, status: updated.verificationStatus, groupId: updated.groupId };
  } catch (e) {
    return { userId, ok: false, error: describeXError(e) };
  }
}

/** Periodic job: re-verify active members not checked within `olderThanDays`. */
export async function runReverification(opts: { olderThanDays?: number; limit?: number; fetcher?: SnapshotFetcher | null } = {}) {
  const cutoff = new Date(Date.now() - (opts.olderThanDays ?? 7) * 86_400_000);
  const users = await prisma.user.findMany({
    where: { status: "ACTIVE", verificationStatus: { in: ["APPROVED", "PENDING"] }, OR: [{ lastVerifiedAt: null }, { lastVerifiedAt: { lt: cutoff } }] },
    orderBy: { lastVerifiedAt: "asc" },
    take: opts.limit ?? 50,
    select: { id: true },
  });
  const results: ReverifyOutcome[] = [];
  for (const u of users) results.push(await reverifyUser(u.id, { fetcher: opts.fetcher }));
  return { checked: results.length, succeeded: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results };
}
