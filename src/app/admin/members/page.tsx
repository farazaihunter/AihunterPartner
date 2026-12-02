import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Search } from "lucide-react";
import { prisma } from "@/lib/db";
import { GROUPS, groupIdForFollowers } from "@/lib/groups";
import { compactNumber, timeAgo } from "@/lib/format";
import { Avatar, Badge, Card, EmptyState, GroupBadge, PageHeader, StatusBadge, cn } from "@/components/ui";
import { UserActions } from "@/components/admin/UserActions";

export const metadata = { title: "Members" };

const TABS = [
  { key: "PENDING", label: "Pending" },
  { key: "APPROVED", label: "Approved" },
  { key: "REJECTED", label: "Rejected" },
  { key: "SUSPENDED", label: "Suspended" },
  { key: "ALL", label: "All" },
] as const;

export default async function AdminMembers({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; group?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.key === sp.status) ? sp.status! : "PENDING";
  const q = sp.q?.trim().replace(/^@/, "").toLowerCase().slice(0, 50) || undefined;
  const group = Number(sp.group) >= 1 && Number(sp.group) <= 4 ? Number(sp.group) : undefined;

  const where: Prisma.UserWhereInput = {
    ...(tab === "SUSPENDED" ? { status: "SUSPENDED" } : tab === "ALL" ? {} : { verificationStatus: tab as "PENDING" | "APPROVED" | "REJECTED" }),
    ...(q ? { username: { contains: q } } : {}),
    ...(group ? { groupId: group } : {}),
  };
  const [users, counts, suspended] = await Promise.all([
    prisma.user.findMany({ where, orderBy: tab === "PENDING" ? { createdAt: "asc" } : { createdAt: "desc" }, take: 100, include: { verification: true } }),
    prisma.user.groupBy({ by: ["verificationStatus"], _count: { _all: true } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
  ]);
  const countFor = (k: string) => (k === "SUSPENDED" ? suspended : k === "ALL" ? counts.reduce((s, c) => s + c._count._all, 0) : (counts.find((c) => c.verificationStatus === k)?._count._all ?? 0));

  return (
    <div>
      <PageHeader title="Members & verification queues" description="Approve or reject applications, suspend accounts and correct group placement." />
      <div className="mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/members?status=${t.key}${q ? `&q=${q}` : ""}`} className={cn("shrink-0 rounded-xl px-3 py-2 text-sm font-medium", tab === t.key ? "bg-navy-900 text-white" : "bg-white text-slate-600 shadow-sm hover:text-navy-900")}>
            {t.label} <span className="opacity-60">{countFor(t.key)}</span>
          </Link>
        ))}
      </div>
      <form className="card mb-4 grid gap-3 p-3 sm:grid-cols-[1fr_auto_auto]" action="/admin/members">
        <input type="hidden" name="status" value={tab} />
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Search username" className="input pl-9" aria-label="Search username" />
        </label>
        <select name="group" defaultValue={group ?? ""} className="input sm:w-44" aria-label="Group">
          <option value="">All groups</option>
          {GROUPS.map((g) => (
            <option key={g.id} value={g.id}>Group {g.id}</option>
          ))}
        </select>
        <button className="rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-medium text-white">Filter</button>
      </form>

      {users.length === 0 ? (
        <EmptyState title="Nobody here" description={tab === "PENDING" ? "No applications are waiting for review." : "No members match."} />
      ) : (
        <Card className="divide-y divide-slate-100" data-testid="member-table">
          {users.map((u) => (
            <div key={u.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center" data-testid={`member-row-${u.username}`}>
              <Link href={`/admin/members/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar src={u.avatarUrl} name={u.displayName} size={40} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-navy-950 hover:underline">@{u.username}</span>
                    <StatusBadge status={u.verificationStatus} />
                    <GroupBadge groupId={u.groupId} />
                    {u.groupOverride && <Badge tone="slate">Manual group</Badge>}
                    {u.status === "SUSPENDED" && <Badge tone="red">Suspended</Badge>}
                    {u.role === "ADMIN" && <Badge tone="navy">Admin</Badge>}
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {compactNumber(u.verification?.followersCount)} followers · {compactNumber(u.verification?.avgViewsLast5)} avg views · joined {timeAgo(u.createdAt)}
                    {u.verification?.needsAdminReview && u.verification.reason ? ` · ${u.verification.reason}` : ""}
                  </p>
                </div>
              </Link>
              <UserActions compact userId={u.id} username={u.username} verificationStatus={u.verificationStatus} status={u.status} groupId={u.groupId} groupOverride={u.groupOverride} suggestedGroupId={groupIdForFollowers(u.verification?.followersCount)} />
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
