// Admin moderation actions. Every action is written to AdminAction (audit log) and,
// where it changes verification or grouping, to VerificationHistory.
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getGroup, groupIdForFollowers } from "@/lib/groups";
import { ApiError } from "./errors";
import { notify } from "./notifications";
import { reverifyUser, type SnapshotFetcher } from "./verification";

type Admin = { id: string };

export type AdminUserAction =
  | { action: "approve"; groupId?: number; note?: string }
  | { action: "reject"; note?: string }
  | { action: "suspend"; note?: string }
  | { action: "unsuspend"; note?: string }
  | { action: "set_group"; groupId: number; note?: string }
  | { action: "clear_group_override" }
  | { action: "reverify" };

export async function performUserAction(admin: Admin, userId: string, input: AdminUserAction, opts: { fetcher?: SnapshotFetcher | null } = {}) {
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { verification: true } });
  if (!user) throw new ApiError(404, "Member not found");
  if (user.id === admin.id && (input.action === "suspend" || input.action === "reject")) throw new ApiError(422, "You can't do that to your own account.");
  const followers = user.verification?.followersCount ?? null;
  const note = "note" in input ? (input.note ?? null) : null;

  const history = (data: Omit<Prisma.VerificationHistoryUncheckedCreateInput, "userId" | "actorId">) =>
    prisma.verificationHistory.create({ data: { userId, actorId: admin.id, followersCount: followers, avgViewsLast5: user.verification?.avgViewsLast5 ?? null, ...data } });
  const log = (type: Prisma.AdminActionUncheckedCreateInput["type"], metadata?: Prisma.InputJsonValue) =>
    prisma.adminAction.create({ data: { adminId: admin.id, type, targetUserId: userId, note, metadata } });

  switch (input.action) {
    case "approve": {
      const computed = groupIdForFollowers(followers);
      const groupId = input.groupId ?? computed ?? user.groupId;
      if (!groupId) throw new ApiError(422, "Follower count is unknown: choose a group to approve this member.");
      const override = input.groupId != null && input.groupId !== computed;
      await prisma.user.update({ where: { id: userId }, data: { verificationStatus: "APPROVED", decidedByAdmin: true, groupId, groupOverride: override } });
      await prisma.xAccountVerification.updateMany({ where: { userId }, data: { status: "APPROVED", needsAdminReview: false, reason: note ? `Approved by admin: ${note}` : "Approved by admin" } });
      await history({ trigger: "ADMIN_DECISION", status: "APPROVED", previousStatus: user.verificationStatus, groupId, previousGroup: user.groupId, reason: note ?? "Approved by admin" });
      await log("APPROVE", { groupId });
      await notify(userId, "VERIFICATION_APPROVED", "You're verified", `An admin approved your membership. Welcome to ${getGroup(groupId)?.name}.`, "/dashboard");
      break;
    }
    case "reject": {
      await prisma.user.update({ where: { id: userId }, data: { verificationStatus: "REJECTED", decidedByAdmin: true, groupId: null, groupOverride: false } });
      await prisma.xAccountVerification.updateMany({ where: { userId }, data: { status: "REJECTED", needsAdminReview: false, reason: note ? `Rejected by admin: ${note}` : "Rejected by admin" } });
      await history({ trigger: "ADMIN_DECISION", status: "REJECTED", previousStatus: user.verificationStatus, groupId: null, previousGroup: user.groupId, reason: note ?? "Rejected by admin" });
      await log("REJECT");
      await notify(userId, "VERIFICATION_REJECTED", "Application not approved", note ?? "An admin reviewed your application and could not approve it.", "/dashboard");
      break;
    }
    case "suspend": {
      if (user.status === "SUSPENDED") break;
      await prisma.user.update({ where: { id: userId }, data: { status: "SUSPENDED" } });
      await log("SUSPEND");
      await notify(userId, "ACCOUNT_SUSPENDED", "Account suspended", note ?? "Your account was suspended for breaking the community guidelines.", null);
      break;
    }
    case "unsuspend": {
      if (user.status === "ACTIVE") break;
      await prisma.user.update({ where: { id: userId }, data: { status: "ACTIVE" } });
      await log("UNSUSPEND");
      await notify(userId, "ACCOUNT_RESTORED", "Account restored", "Your account is active again.", "/dashboard");
      break;
    }
    case "set_group": {
      if (user.verificationStatus !== "APPROVED") throw new ApiError(422, "Approve the member before assigning a group.");
      await prisma.user.update({ where: { id: userId }, data: { groupId: input.groupId, groupOverride: true } });
      await history({ trigger: "GROUP_OVERRIDE", status: user.verificationStatus, previousStatus: user.verificationStatus, groupId: input.groupId, previousGroup: user.groupId, reason: note ?? "Manual group correction" });
      await log("GROUP_OVERRIDE", { from: user.groupId, to: input.groupId });
      if (user.groupId !== input.groupId) await notify(userId, "GROUP_CHANGED", "Your group changed", `An admin moved you to ${getGroup(input.groupId)?.name}.`, "/group");
      break;
    }
    case "clear_group_override": {
      const groupId = user.verificationStatus === "APPROVED" ? (groupIdForFollowers(followers) ?? user.groupId) : null;
      await prisma.user.update({ where: { id: userId }, data: { groupOverride: false, groupId } });
      await history({ trigger: "GROUP_OVERRIDE", status: user.verificationStatus, previousStatus: user.verificationStatus, groupId, previousGroup: user.groupId, reason: "Override cleared: group follows verified followers" });
      await log("CLEAR_GROUP_OVERRIDE", { from: user.groupId, to: groupId });
      break;
    }
    case "reverify": {
      const outcome = await reverifyUser(userId, { actorId: admin.id, fetcher: opts.fetcher });
      await log("REVERIFY", outcome as unknown as Prisma.InputJsonValue);
      if (!outcome.ok) throw new ApiError(422, outcome.error ?? "Re-verification failed");
      break;
    }
  }
  return prisma.user.findUnique({ where: { id: userId }, include: { verification: true, group: true } });
}

export async function resolveReport(admin: Admin, reportId: string, action: "resolve_remove" | "resolve_keep" | "dismiss", note?: string) {
  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) throw new ApiError(404, "Report not found");
  if (report.status !== "OPEN") throw new ApiError(409, "Report already handled");

  if (action === "resolve_remove") {
    if (report.postId) {
      await prisma.post.update({ where: { id: report.postId }, data: { removed: true, removedReason: "Removed after report" } });
      await prisma.adminAction.create({ data: { adminId: admin.id, type: "REMOVE_POST", targetUserId: report.reportedUserId, targetId: report.postId, note } });
    } else if (report.commentId) {
      await prisma.comment.update({ where: { id: report.commentId }, data: { removed: true } });
      await prisma.adminAction.create({ data: { adminId: admin.id, type: "REMOVE_COMMENT", targetUserId: report.reportedUserId, targetId: report.commentId, note } });
    } else if (report.discussionId) {
      await prisma.discussion.update({ where: { id: report.discussionId }, data: { removed: true } });
      await prisma.adminAction.create({ data: { adminId: admin.id, type: "REMOVE_DISCUSSION", targetUserId: report.reportedUserId, targetId: report.discussionId, note } });
    } else if (report.reportedUserId) {
      await performUserAction(admin, report.reportedUserId, { action: "suspend", note: note ?? "Suspended after report" });
    }
    if (report.reportedUserId && (report.postId || report.commentId || report.discussionId)) {
      await notify(report.reportedUserId, "CONTENT_REMOVED", "Content removed by a moderator", "Content you posted was removed after a report for breaking the community guidelines.", null);
    }
    // Close other open reports on the same target.
    const sameTarget: Prisma.ReportWhereInput = report.postId
      ? { postId: report.postId }
      : report.commentId
        ? { commentId: report.commentId }
        : report.discussionId
          ? { discussionId: report.discussionId }
          : { targetType: "USER", reportedUserId: report.reportedUserId };
    await prisma.report.updateMany({ where: { status: "OPEN", id: { not: report.id }, ...sameTarget }, data: { status: "RESOLVED", resolvedById: admin.id, resolvedAt: new Date() } });
  }
  const status = action === "dismiss" ? "DISMISSED" : "RESOLVED";
  await prisma.report.update({ where: { id: reportId }, data: { status, resolvedById: admin.id, resolvedAt: new Date() } });
  await prisma.adminAction.create({ data: { adminId: admin.id, type: action === "dismiss" ? "DISMISS_REPORT" : "RESOLVE_REPORT", targetId: reportId, targetUserId: report.reportedUserId, note, metadata: { action } } });
  await notify(report.reporterId, "REPORT_RESOLVED", "Thanks for your report", action === "resolve_remove" ? "A moderator reviewed your report and took action." : "A moderator reviewed your report.", null);
}
