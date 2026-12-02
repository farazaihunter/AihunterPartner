// Community content services shared by API routes.
import type { PostCategory, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { canPostInGroup, canRemoveContent, canViewGroup, isAdmin } from "@/lib/access";
import { checkSpam, contentFingerprint } from "@/lib/spam";
import { parseXPostUrl } from "@/lib/x-url";
import { fetchPostMetrics } from "@/lib/x-api";
import { ApiError } from "./errors";
import { notify } from "./notifications";
import type { CurrentUser } from "./session";

function assertNotSpam(text: string) {
  const verdict = checkSpam(text);
  if (!verdict.ok) throw new ApiError(422, verdict.reason);
}

async function assertNotDuplicate(authorId: string, body: string, kind: "post" | "comment" | "discussion") {
  const fp = contentFingerprint(body);
  if (fp.length < 8) return;
  const since = new Date(Date.now() - 24 * 3600_000);
  const where = { authorId, createdAt: { gte: since } };
  const texts =
    kind === "post"
      ? (await prisma.post.findMany({ where, select: { content: true }, take: 50 })).map((r) => r.content)
      : kind === "comment"
        ? (await prisma.comment.findMany({ where, select: { body: true }, take: 100 })).map((r) => r.body)
        : (await prisma.discussion.findMany({ where, select: { body: true }, take: 50 })).map((r) => r.body);
  if (texts.some((t) => contentFingerprint(t) === fp)) throw new ApiError(422, "You already posted this. Duplicate content is treated as spam.");
}

export async function createPost(user: CurrentUser, input: { xUrl: string; content: string; category: PostCategory }) {
  const parsed = parseXPostUrl(input.xUrl);
  if (!parsed) throw new ApiError(422, "Paste a link to a post on X, like https://x.com/yourname/status/123…");
  if (parsed.username && parsed.username.toLowerCase() !== user.username.toLowerCase() && !isAdmin(user)) {
    throw new ApiError(422, `Share your own posts: this link belongs to @${parsed.username}.`);
  }
  assertNotSpam(input.content);
  const existing = await prisma.post.findUnique({ where: { authorId_xPostId: { authorId: user.id, xPostId: parsed.postId } } });
  if (existing && !existing.removed) throw new ApiError(409, "You've already shared this post.");
  await assertNotDuplicate(user.id, input.content, "post");

  let metrics: Prisma.InputJsonValue | undefined;
  if (process.env.X_BEARER_TOKEN) {
    const m = await fetchPostMetrics(parsed.postId, process.env.X_BEARER_TOKEN);
    if (m) {
      if (m.authorId && m.authorId !== user.xUserId && !isAdmin(user)) throw new ApiError(422, "Share your own posts: this post belongs to another account.");
      metrics = m as unknown as Prisma.InputJsonValue;
    }
  }
  const data = { xUrl: parsed.canonicalUrl, content: input.content, category: input.category, groupId: user.groupId, metrics, removed: false, removedReason: null, createdAt: new Date() };
  return existing ? prisma.post.update({ where: { id: existing.id }, data }) : prisma.post.create({ data: { ...data, authorId: user.id, xPostId: parsed.postId } });
}

export async function createDiscussion(user: CurrentUser, input: { groupId: number; kind: "DISCUSSION" | "INTRODUCTION"; title: string; body: string }) {
  if (!canPostInGroup(user, input.groupId)) throw new ApiError(403, "You can only post in your own group.");
  assertNotSpam(`${input.title}\n${input.body}`);
  await assertNotDuplicate(user.id, input.body, "discussion");
  return prisma.discussion.create({ data: { ...input, authorId: user.id } });
}

export async function createComment(user: CurrentUser, input: { postId?: string; discussionId?: string; body: string }) {
  assertNotSpam(input.body);
  if (input.postId) {
    const post = await prisma.post.findUnique({ where: { id: input.postId } });
    if (!post || post.removed) throw new ApiError(404, "Post not found");
    await assertNotDuplicate(user.id, input.body, "comment");
    const comment = await prisma.comment.create({ data: { authorId: user.id, postId: post.id, body: input.body } });
    if (post.authorId !== user.id) {
      await notify(post.authorId, "COMMENT_ON_POST", "New feedback on your post", `@${user.username}: ${input.body.slice(0, 120)}`, `/feed?post=${post.id}`);
    }
    return comment;
  }
  const discussion = await prisma.discussion.findUnique({ where: { id: input.discussionId! } });
  if (!discussion || discussion.removed) throw new ApiError(404, "Discussion not found");
  if (!canViewGroup(user, discussion.groupId)) throw new ApiError(403, "You can only reply in your own group.");
  await assertNotDuplicate(user.id, input.body, "comment");
  const comment = await prisma.comment.create({ data: { authorId: user.id, discussionId: discussion.id, body: input.body } });
  if (discussion.authorId !== user.id) {
    await notify(discussion.authorId, "COMMENT_ON_DISCUSSION", "New reply in your discussion", `@${user.username} replied to “${discussion.title.slice(0, 60)}”`, `/discussions/${discussion.id}`);
  }
  return comment;
}

export async function listComments(user: CurrentUser, target: { postId?: string; discussionId?: string }) {
  if (target.discussionId) {
    const d = await prisma.discussion.findUnique({ where: { id: target.discussionId } });
    if (!d || !canViewGroup(user, d.groupId)) throw new ApiError(404, "Discussion not found");
  }
  return prisma.comment.findMany({
    where: { removed: false, ...(target.postId ? { postId: target.postId } : { discussionId: target.discussionId }), author: { status: "ACTIVE" } },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: { author: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
  });
}

async function logRemoval(user: CurrentUser, authorId: string, type: "REMOVE_POST" | "REMOVE_COMMENT" | "REMOVE_DISCUSSION", targetId: string, what: string) {
  if (user.id === authorId) return;
  await prisma.adminAction.create({ data: { adminId: user.id, type, targetUserId: authorId, targetId } });
  await notify(authorId, "CONTENT_REMOVED", "Content removed by a moderator", `Your ${what} was removed for breaking the community guidelines.`, "/feed");
}

export async function removePost(user: CurrentUser, id: string) {
  const post = await prisma.post.findUnique({ where: { id } });
  if (!post || post.removed) throw new ApiError(404, "Post not found");
  if (!canRemoveContent(user, post.authorId)) throw new ApiError(403, "You can't remove this post");
  await prisma.post.update({ where: { id }, data: { removed: true, removedReason: user.id === post.authorId ? "Deleted by author" : "Removed by moderator" } });
  await logRemoval(user, post.authorId, "REMOVE_POST", id, "post");
}

export async function removeComment(user: CurrentUser, id: string) {
  const c = await prisma.comment.findUnique({ where: { id } });
  if (!c || c.removed) throw new ApiError(404, "Comment not found");
  if (!canRemoveContent(user, c.authorId)) throw new ApiError(403, "You can't remove this comment");
  await prisma.comment.update({ where: { id }, data: { removed: true } });
  await logRemoval(user, c.authorId, "REMOVE_COMMENT", id, "comment");
}

export async function removeDiscussion(user: CurrentUser, id: string) {
  const d = await prisma.discussion.findUnique({ where: { id } });
  if (!d || d.removed) throw new ApiError(404, "Discussion not found");
  if (!canRemoveContent(user, d.authorId)) throw new ApiError(403, "You can't remove this discussion");
  await prisma.discussion.update({ where: { id }, data: { removed: true } });
  await logRemoval(user, d.authorId, "REMOVE_DISCUSSION", id, "discussion");
}

export async function createReport(user: CurrentUser, input: { targetType: "POST" | "COMMENT" | "DISCUSSION" | "USER"; targetId: string; reason: string; details?: string }) {
  const data: Prisma.ReportUncheckedCreateInput = { reporterId: user.id, targetType: input.targetType, reason: input.reason, details: input.details || null };
  if (input.targetType === "POST") {
    const p = await prisma.post.findUnique({ where: { id: input.targetId } });
    if (!p) throw new ApiError(404, "Post not found");
    Object.assign(data, { postId: p.id, reportedUserId: p.authorId });
  } else if (input.targetType === "COMMENT") {
    const c = await prisma.comment.findUnique({ where: { id: input.targetId } });
    if (!c) throw new ApiError(404, "Comment not found");
    Object.assign(data, { commentId: c.id, reportedUserId: c.authorId });
  } else if (input.targetType === "DISCUSSION") {
    const d = await prisma.discussion.findUnique({ where: { id: input.targetId } });
    if (!d || !canViewGroup(user, d.groupId)) throw new ApiError(404, "Discussion not found");
    Object.assign(data, { discussionId: d.id, reportedUserId: d.authorId });
  } else {
    const u = await prisma.user.findUnique({ where: { id: input.targetId } });
    if (!u) throw new ApiError(404, "Member not found");
    data.reportedUserId = u.id;
  }
  if (data.reportedUserId === user.id) throw new ApiError(422, "You can't report your own content.");
  const dupe = await prisma.report.findFirst({
    where: { reporterId: user.id, status: "OPEN", targetType: input.targetType, postId: data.postId ?? null, commentId: data.commentId ?? null, discussionId: data.discussionId ?? null, reportedUserId: data.reportedUserId ?? null },
  });
  if (dupe) return dupe;
  return prisma.report.create({ data });
}
