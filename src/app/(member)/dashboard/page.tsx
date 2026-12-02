import Link from "next/link";
import { ArrowRight, CalendarDays, Eye, Lock, Users } from "lucide-react";
import { requireUser } from "@/server/session";
import { prisma } from "@/lib/db";
import { canAccessCommunity } from "@/lib/access";
import { getGroup, groupRangeLabel } from "@/lib/groups";
import { accountAgeDays, type CheckResult } from "@/lib/eligibility";
import { compactNumber, formatNumber, timeAgo } from "@/lib/format";
import { Alert, ButtonLink, Card, EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui";
import { VerificationChecks } from "@/components/VerificationChecks";

export const metadata = { title: "Dashboard" };

function ageLabel(created: Date | null | undefined) {
  if (!created) return "—";
  const days = accountAgeDays(created, new Date());
  return `${Math.floor(days / 365)}y ${Math.floor((days % 365) / 30)}m`;
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ locked?: string }> }) {
  const user = await requireUser();
  const { locked } = await searchParams;
  const v = user.verification;
  const group = getGroup(user.groupId);
  const community = canAccessCommunity(user);
  const checks = (v?.checks as CheckResult[] | undefined) ?? [];

  const [recentPosts, notifications, groupCount] = await Promise.all([
    community && user.groupId
      ? prisma.post.findMany({
          where: { groupId: user.groupId, removed: false, author: { status: "ACTIVE", verificationStatus: "APPROVED" } },
          orderBy: { createdAt: "desc" },
          take: 4,
          include: { author: { select: { username: true, displayName: true } } },
        })
      : Promise.resolve([]),
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 4 }),
    user.groupId ? prisma.user.count({ where: { groupId: user.groupId, status: "ACTIVE", verificationStatus: "APPROVED" } }) : Promise.resolve(0),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${user.displayName.split(" ")[0]}`} description="Your membership, verified metrics and community activity." />

      {locked && !community && <Alert tone="amber">The community opens once your membership is approved.</Alert>}

      <Card className="p-6" data-testid="membership-status">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">Membership status</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={user.verificationStatus} />
              {group && (
                <span className="text-sm font-medium text-navy-900" data-testid="group-name">
                  Group {group.id} · {group.name}
                </span>
              )}
            </div>
            <p className="mt-3 max-w-xl text-sm text-slate-600">
              {user.verificationStatus === "APPROVED" && `You're in. ${group ? `${group.name} is for creators with ${groupRangeLabel(group)}.` : ""}`}
              {user.verificationStatus === "PENDING" &&
                "Some of your data could not be confirmed automatically (for example post views on the current X API plan). An admin will review your application; you'll be notified here."}
              {user.verificationStatus === "REJECTED" && `${v?.reason ?? "Your account does not meet the criteria yet."} You can sign in again later to re-check.`}
            </p>
          </div>
          {community && (
            <ButtonLink href="/group" variant="secondary" size="sm">
              Open my group <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          )}
        </div>
        {checks.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-2">
            <VerificationChecks checks={checks} />
          </div>
        )}
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Followers" value={formatNumber(v?.followersCount)} icon={<Users className="h-4 w-4" />} hint={<span className="inline-flex items-center gap-1"><Lock className="h-3 w-3" /> Verified from X</span>} />
        <StatCard label="Avg views (last 5)" value={compactNumber(v?.avgViewsLast5)} icon={<Eye className="h-4 w-4" />} hint={v?.avgViewsLast5 == null ? "Awaiting admin verification" : "Verified from X"} />
        <StatCard label="Account age" value={ageLabel(v?.accountCreatedAt)} icon={<CalendarDays className="h-4 w-4" />} hint="Verified from X" />
        <StatCard label="Group members" value={group ? formatNumber(groupCount) : "—"} hint={group ? group.name : "Assigned after approval"} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-navy-950">Latest in your group</h2>
            {community && <Link href="/feed" className="text-sm font-medium text-accent hover:underline">View feed</Link>}
          </div>
          {!community ? (
            <EmptyState title="Community locked" description="Your group's feed appears here once you're approved." icon={<Lock className="h-6 w-6" />} />
          ) : recentPosts.length === 0 ? (
            <EmptyState title="No posts yet" description="Be the first to share one of your X posts with your group." action={<ButtonLink href="/feed" size="sm">Share a post</ButtonLink>} />
          ) : (
            <ul className="space-y-3">
              {recentPosts.map((p) => (
                <li key={p.id} className="rounded-xl border border-slate-100 p-3">
                  <p className="line-clamp-2 text-sm text-navy-900">{p.content}</p>
                  <p className="mt-1 text-xs text-slate-500">@{p.author.username} · {timeAgo(p.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-navy-950">Recent notifications</h2>
            <Link href="/notifications" className="text-sm font-medium text-accent hover:underline">See all</Link>
          </div>
          {notifications.length === 0 ? (
            <EmptyState title="All caught up" description="Updates about your membership and replies show up here." />
          ) : (
            <ul className="space-y-3">
              {notifications.map((n) => (
                <li key={n.id} className="flex gap-3 rounded-xl border border-slate-100 p-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-slate-200" : "bg-accent"}`} />
                  <div>
                    <p className="text-sm font-medium text-navy-950">{n.title}</p>
                    <p className="text-xs text-slate-500">{timeAgo(n.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
