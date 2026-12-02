import Link from "next/link";
import { notFound } from "next/navigation";
import { BookOpen, MessagesSquare, Newspaper, ShieldAlert, Sparkles, Users } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { prisma } from "@/lib/db";
import { canViewGroup, isAdmin } from "@/lib/access";
import { getGroupBySlug, groupRangeLabel } from "@/lib/groups";
import { getDiscussions, getFeed, getGroupMembers } from "@/server/queries";
import { compactNumber, timeAgo } from "@/lib/format";
import { Avatar, Card, EmptyState, cn } from "@/components/ui";
import { DiscussionComposer } from "@/components/group/DiscussionComposer";
import { PostCard } from "@/components/feed/PostCard";
import { ReportButton } from "@/components/feed/ReportButton";

const TABS = [
  { key: "discussions", label: "Discussions", icon: MessagesSquare },
  { key: "introductions", label: "Introductions", icon: Sparkles },
  { key: "posts", label: "Shared posts", icon: Newspaper },
  { key: "members", label: "Members", icon: Users },
  { key: "guidelines", label: "Guidelines", icon: BookOpen },
] as const;

export default async function GroupPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireCommunityMember();
  const { slug } = await params;
  const { tab: rawTab } = await searchParams;
  const group = getGroupBySlug(slug);
  if (!group) notFound();
  if (!canViewGroup(user, group.id)) {
    return <EmptyState icon={<ShieldAlert className="h-6 w-6" />} title="This group is private" description="Each group community is only visible to its own members." />;
  }
  const tab = TABS.some((t) => t.key === rawTab) ? rawTab! : "discussions";
  const memberCount = await prisma.user.count({ where: { groupId: group.id, status: "ACTIVE", verificationStatus: "APPROVED" } });
  const admin = isAdmin(user);

  return (
    <div>
      <Card className="mb-6 overflow-hidden">
        <div className="bg-gradient-to-r from-navy-950 to-navy-700 px-6 py-7 text-white">
          <p className="text-sm text-navy-200">Group {group.id} · Private community</p>
          <h1 className="mt-1 text-2xl font-semibold" data-testid="group-title">{group.name}</h1>
          <p className="mt-1 text-sm text-navy-100">{groupRangeLabel(group)} · {memberCount} members</p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 py-2" aria-label="Group sections">
          {TABS.map((t) => (
            <Link key={t.key} href={`/groups/${group.slug}?tab=${t.key}`} className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium", tab === t.key ? "bg-navy-50 text-navy-900" : "text-slate-500 hover:text-navy-900")}>
              <t.icon className="h-4 w-4" /> {t.label}
            </Link>
          ))}
        </nav>
      </Card>

      {(tab === "discussions" || tab === "introductions") && <DiscussionList groupId={group.id} kind={tab === "introductions" ? "INTRODUCTION" : "DISCUSSION"} viewerId={user.id} />}
      {tab === "posts" && <GroupPosts groupId={group.id} viewerId={user.id} admin={admin} />}
      {tab === "members" && <MemberList groupId={group.id} viewerId={user.id} admin={admin} />}
      {tab === "guidelines" && (
        <Card className="p-6">
          <h2 className="mb-3 font-semibold text-navy-950">Community guidelines</h2>
          <ul className="space-y-2">
            {group.guidelines.split("\n").map((line) => (
              <li key={line} className="flex gap-2 text-sm text-slate-700">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                {line}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

async function DiscussionList({ groupId, kind, viewerId }: { groupId: number; kind: "DISCUSSION" | "INTRODUCTION"; viewerId: string }) {
  const items = await getDiscussions(groupId, kind);
  return (
    <div>
      <DiscussionComposer groupId={groupId} kind={kind} />
      {items.length === 0 ? (
        <EmptyState title={kind === "INTRODUCTION" ? "No introductions yet" : "No discussions yet"} description="Start the first one above." />
      ) : (
        <div className="space-y-3">
          {items.map((d) => (
            <Card key={d.id} className="p-5" data-testid="discussion">
              <div className="flex items-start gap-3">
                <Avatar src={d.author.avatarUrl} name={d.author.displayName} size={36} />
                <div className="min-w-0 flex-1">
                  <Link href={`/discussions/${d.id}`} className="font-semibold text-navy-950 hover:underline">{d.title}</Link>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{d.body}</p>
                  <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
                    <span>@{d.author.username}</span>
                    <span>{timeAgo(d.createdAt)}</span>
                    <span>{d._count.comments} replies</span>
                  </div>
                </div>
                {d.author.id !== viewerId && <ReportButton targetType="DISCUSSION" targetId={d.id} label="" />}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

async function GroupPosts({ groupId, viewerId, admin }: { groupId: number; viewerId: string; admin: boolean }) {
  const { items } = await getFeed({ group: groupId, take: 30 });
  if (items.length === 0) return <EmptyState title="No shared posts in this group yet" description="Share a post from the Community Feed." />;
  return (
    <div className="space-y-4">
      {items.map((p) => (
        <PostCard key={p.id} post={p} viewerId={viewerId} canModerate={admin} />
      ))}
    </div>
  );
}

async function MemberList({ groupId, viewerId, admin }: { groupId: number; viewerId: string; admin: boolean }) {
  const members = await getGroupMembers(groupId);
  if (members.length === 0) return <EmptyState title="No members yet" />;
  return (
    <Card className="divide-y divide-slate-100">
      {members.map((m) => {
        const showMetrics = m.showMetrics || admin || m.id === viewerId;
        return (
          <div key={m.id} className="flex items-center gap-3 px-5 py-3" data-testid="group-member">
            <Avatar src={m.avatarUrl} name={m.displayName} size={36} />
            <div className="min-w-0 flex-1">
              <Link href={`/creators/${m.username}`} className="text-sm font-medium text-navy-950 hover:underline">{m.displayName}</Link>
              <p className="truncate text-xs text-slate-500">@{m.username}{m.headline ? ` · ${m.headline}` : ""}</p>
            </div>
            <span className="text-xs text-slate-500">{showMetrics ? `${compactNumber(m.verification?.followersCount)} followers` : ""}</span>
          </div>
        );
      })}
    </Card>
  );
}
