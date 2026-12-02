import type { PostCategory, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { GROUPS } from "@/lib/groups";

const communityAuthor = { status: "ACTIVE", verificationStatus: "APPROVED" } satisfies Prisma.UserWhereInput;

export const authorSelect = { id: true, username: true, displayName: true, avatarUrl: true, groupId: true, role: true } satisfies Prisma.UserSelect;

export type FeedFilters = { group?: number; category?: PostCategory; q?: string; cursor?: string; take?: number };

function userSearch(q: string): Prisma.UserWhereInput {
  return { OR: [{ username: { contains: q.toLowerCase() } }, { displayName: { contains: q, mode: "insensitive" } }] };
}

export async function getFeed(filters: FeedFilters) {
  const take = Math.min(filters.take ?? 20, 50);
  const q = filters.q?.replace(/^@/, "").trim();
  const where: Prisma.PostWhereInput = {
    removed: false,
    author: { ...communityAuthor, ...(q ? userSearch(q) : {}) },
    ...(filters.group ? { groupId: filters.group } : {}),
    ...(filters.category ? { category: filters.category } : {}),
  };
  const posts = await prisma.post.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(filters.cursor ? { cursor: { id: filters.cursor }, skip: 1 } : {}),
    include: { author: { select: authorSelect }, group: true, _count: { select: { comments: { where: { removed: false } } } } },
  });
  const hasMore = posts.length > take;
  const items = hasMore ? posts.slice(0, take) : posts;
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

export type FeedItem = Awaited<ReturnType<typeof getFeed>>["items"][number];

export async function getCreators(filters: { q?: string; group?: number; niche?: PostCategory; viewerId: string; includeHidden?: boolean }) {
  const q = filters.q?.replace(/^@/, "").trim();
  return prisma.user.findMany({
    where: {
      ...communityAuthor,
      AND: [
        ...(filters.includeHidden ? [] : [{ OR: [{ showInDirectory: true }, { id: filters.viewerId }] }]),
        ...(q ? [userSearch(q)] : []),
      ],
      ...(filters.group ? { groupId: filters.group } : {}),
      ...(filters.niche ? { niche: filters.niche } : {}),
    },
    orderBy: [{ verification: { followersCount: "desc" } }, { createdAt: "asc" }],
    take: 60,
    include: { verification: true, group: true, _count: { select: { posts: { where: { removed: false } } } } },
  });
}

export async function getGroupMembers(groupId: number) {
  return prisma.user.findMany({ where: { ...communityAuthor, groupId }, orderBy: { createdAt: "asc" }, include: { verification: true }, take: 200 });
}

export async function getDiscussions(groupId: number, kind: "DISCUSSION" | "INTRODUCTION") {
  return prisma.discussion.findMany({
    where: { groupId, kind, removed: false, author: { status: "ACTIVE" } },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { author: { select: authorSelect }, _count: { select: { comments: { where: { removed: false } } } } },
  });
}

export async function getAdminStats() {
  const since = new Date(Date.now() - 29 * 86_400_000);
  since.setUTCHours(0, 0, 0, 0);
  const [total, byStatus, suspended, byGroup, openReports, recentUsers, posts] = await Promise.all([
    prisma.user.count(),
    prisma.user.groupBy({ by: ["verificationStatus"], _count: { _all: true } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.user.groupBy({ by: ["groupId"], where: { verificationStatus: "APPROVED", status: "ACTIVE" }, _count: { _all: true } }),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true, verificationStatus: true } }),
    prisma.post.count({ where: { removed: false } }),
  ]);
  const statusCount = (s: string) => byStatus.find((b) => b.verificationStatus === s)?._count._all ?? 0;

  const days: { date: string; registrations: number; approved: number }[] = [];
  for (let i = 0; i < 30; i++) days.push({ date: new Date(since.getTime() + i * 86_400_000).toISOString().slice(0, 10), registrations: 0, approved: 0 });
  for (const u of recentUsers) {
    const day = days.find((d) => d.date === u.createdAt.toISOString().slice(0, 10));
    if (day) {
      day.registrations++;
      if (u.verificationStatus === "APPROVED") day.approved++;
    }
  }
  return {
    total,
    pending: statusCount("PENDING"),
    approved: statusCount("APPROVED"),
    rejected: statusCount("REJECTED"),
    suspended,
    openReports,
    posts,
    groups: GROUPS.map((g) => ({ id: g.id, name: g.name, slug: g.slug, members: byGroup.find((b) => b.groupId === g.id)?._count._all ?? 0 })),
    registrations: days,
  };
}

export type AdminStats = Awaited<ReturnType<typeof getAdminStats>>;
