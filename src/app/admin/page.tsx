import Link from "next/link";
import { CheckCircle2, Clock, Flag, Newspaper, Users, XCircle } from "lucide-react";
import { prisma } from "@/lib/db";
import { getAdminStats } from "@/server/queries";
import { groupIdForFollowers } from "@/lib/groups";
import { formatNumber, timeAgo } from "@/lib/format";
import { Avatar, Card, EmptyState, PageHeader, StatCard, StatusBadge } from "@/components/ui";
import { GroupsChart, RegistrationsChart, StatusChart } from "@/components/admin/AdminCharts";
import { UserActions } from "@/components/admin/UserActions";
import { ReverifyAll } from "@/components/admin/ReverifyAll";

export const metadata = { title: "Overview" };

export default async function AdminOverview() {
  const [stats, pendingUsers, recent] = await Promise.all([
    getAdminStats(),
    prisma.user.findMany({ where: { verificationStatus: "PENDING" }, orderBy: { createdAt: "asc" }, take: 5, include: { verification: true } }),
    prisma.user.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { verification: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Admin dashboard" description="Members, verification queues, moderation and growth." action={<ReverifyAll />} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6" data-testid="admin-stats">
        <StatCard label="Total registered" value={formatNumber(stats.total)} icon={<Users className="h-4 w-4" />} />
        <StatCard label="Pending" value={formatNumber(stats.pending)} icon={<Clock className="h-4 w-4" />} />
        <StatCard label="Approved" value={formatNumber(stats.approved)} icon={<CheckCircle2 className="h-4 w-4" />} />
        <StatCard label="Rejected" value={formatNumber(stats.rejected)} icon={<XCircle className="h-4 w-4" />} />
        <StatCard label="Open reports" value={formatNumber(stats.openReports)} icon={<Flag className="h-4 w-4" />} />
        <StatCard label="Shared posts" value={formatNumber(stats.posts)} icon={<Newspaper className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <h2 className="font-semibold text-navy-950">Registration activity</h2>
          <p className="mb-4 text-sm text-slate-500">New sign-ups per day, last 30 days</p>
          <RegistrationsChart data={stats.registrations} />
        </Card>
        <Card className="p-6">
          <h2 className="font-semibold text-navy-950">Verification status</h2>
          <p className="mb-2 text-sm text-slate-500">{stats.suspended} suspended</p>
          <StatusChart pending={stats.pending} approved={stats.approved} rejected={stats.rejected} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="font-semibold text-navy-950">Members per group</h2>
          <p className="mb-4 text-sm text-slate-500">Approved, active members</p>
          <GroupsChart data={stats.groups} />
          <ul className="mt-2 grid grid-cols-2 gap-2 text-sm" data-testid="group-counts">
            {stats.groups.map((g) => (
              <li key={g.id} className="rounded-lg bg-slate-50 px-3 py-2">G{g.id} {g.name.replace(" Creators", "")}: <strong>{g.members}</strong></li>
            ))}
          </ul>
        </Card>
        <Card className="p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-navy-950">Pending review</h2>
            <Link href="/admin/members?status=PENDING" className="text-sm font-medium text-accent hover:underline">Open queue</Link>
          </div>
          {pendingUsers.length === 0 ? (
            <EmptyState title="Queue is clear" description="No applications need manual review." />
          ) : (
            <ul className="divide-y divide-slate-100" data-testid="pending-queue">
              {pendingUsers.map((u) => (
                <li key={u.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <Link href={`/admin/members/${u.id}`} className="flex min-w-0 items-center gap-3">
                    <Avatar src={u.avatarUrl} name={u.displayName} size={36} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-navy-950">@{u.username}</p>
                      <p className="line-clamp-1 text-xs text-slate-500">{u.verification?.reason ?? "Awaiting review"}</p>
                    </div>
                  </Link>
                  <UserActions compact userId={u.id} username={u.username} verificationStatus={u.verificationStatus} status={u.status} groupId={u.groupId} groupOverride={u.groupOverride} suggestedGroupId={groupIdForFollowers(u.verification?.followersCount)} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-3 font-semibold text-navy-950">Latest registrations</h2>
        <ul className="divide-y divide-slate-100">
          {recent.map((u) => (
            <li key={u.id} className="flex items-center justify-between py-2.5">
              <Link href={`/admin/members/${u.id}`} className="flex items-center gap-3 hover:underline">
                <Avatar src={u.avatarUrl} name={u.displayName} size={28} />
                <span className="text-sm text-navy-950">@{u.username}</span>
              </Link>
              <div className="flex items-center gap-3">
                <span className="hidden text-xs text-slate-500 sm:inline">{formatNumber(u.verification?.followersCount)} followers</span>
                <StatusBadge status={u.verificationStatus} />
                <span className="w-16 text-right text-xs text-slate-400">{timeAgo(u.createdAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
