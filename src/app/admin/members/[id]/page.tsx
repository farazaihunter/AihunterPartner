import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { prisma } from "@/lib/db";
import { getGroup, groupIdForFollowers } from "@/lib/groups";
import type { CheckResult } from "@/lib/eligibility";
import { formatDate, formatNumber } from "@/lib/format";
import { Avatar, Badge, Card, PageHeader, GroupBadge, StatusBadge } from "@/components/ui";
import { VerificationChecks } from "@/components/VerificationChecks";
import { UserActions } from "@/components/admin/UserActions";

export default async function AdminMemberDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      verification: true,
      verificationHistory: { orderBy: { createdAt: "desc" }, take: 30, include: { actor: { select: { username: true } } } },
      adminActionsAgainst: { orderBy: { createdAt: "desc" }, take: 30, include: { admin: { select: { username: true } } } },
      _count: { select: { posts: true, comments: true, reportsAgainst: true } },
    },
  });
  if (!user) notFound();
  const v = user.verification;

  return (
    <div className="space-y-6">
      <Link href="/admin/members" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900"><ArrowLeft className="h-4 w-4" /> Members</Link>
      <PageHeader title={`@${user.username}`} description={user.displayName} />
      <Card className="p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex items-center gap-4">
            <Avatar src={user.avatarUrl} name={user.displayName} size={64} />
            <div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={user.verificationStatus} />
                <GroupBadge groupId={user.groupId} />
                {user.groupOverride && <Badge>Manual group</Badge>}
                {user.status === "SUSPENDED" && <Badge tone="red">Suspended</Badge>}
                {user.role === "ADMIN" && <Badge tone="navy">Admin</Badge>}
              </div>
              <a href={`https://x.com/${user.username}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-accent hover:underline">View on X <ExternalLink className="h-3.5 w-3.5" /></a>
              <p className="mt-1 text-xs text-slate-500">
                X user id {user.xUserId} · joined {formatDate(user.createdAt)} · {user._count.posts} posts · {user._count.comments} comments · {user._count.reportsAgainst} reports
              </p>
            </div>
          </div>
          <UserActions userId={user.id} username={user.username} verificationStatus={user.verificationStatus} status={user.status} groupId={user.groupId} groupOverride={user.groupOverride} suggestedGroupId={groupIdForFollowers(v?.followersCount)} />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-semibold text-navy-950">Latest verification</h2>
          <p className="text-sm text-slate-500">Source: {v?.source ?? "—"} · checked {formatDate(v?.checkedAt)} {v?.needsAdminReview && <Badge tone="amber">Needs review</Badge>}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ["Followers", formatNumber(v?.followersCount)],
              ["Following", formatNumber(v?.followingCount)],
              ["Posts", formatNumber(v?.tweetCount)],
              ["Listed", formatNumber(v?.listedCount)],
              ["Avg views (5)", formatNumber(v?.avgViewsLast5)],
              ["Created", formatDate(v?.accountCreatedAt)],
            ].map(([k, val]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-1 text-sm font-semibold text-navy-950">{val}</dd>
              </div>
            ))}
          </dl>
          {v && (
            <div className="mt-3">
              <VerificationChecks checks={(v.checks as CheckResult[]) ?? []} />
              <p className="mt-2 text-sm text-slate-600">{v.reason}</p>
            </div>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="mb-3 font-semibold text-navy-950">Verification history</h2>
          <ul className="divide-y divide-slate-100" data-testid="member-history">
            {user.verificationHistory.map((h) => (
              <li key={h.id} className="py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2"><StatusBadge status={h.status} /><span className="text-navy-900">{h.trigger.replace(/_/g, " ").toLowerCase()}</span></span>
                  <span className="text-xs text-slate-400">{formatDate(h.createdAt)}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {h.previousGroup !== h.groupId ? `Group ${getGroup(h.previousGroup)?.id ?? "–"} → ${getGroup(h.groupId)?.id ?? "–"} · ` : ""}
                  {formatNumber(h.followersCount)} followers{h.actor ? ` · by @${h.actor.username}` : ""} · {h.reason}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-3 font-semibold text-navy-950">Admin actions</h2>
        {user.adminActionsAgainst.length === 0 ? (
          <p className="text-sm text-slate-500">No admin actions yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {user.adminActionsAgainst.map((a) => (
              <li key={a.id} className="flex justify-between py-2 text-sm">
                <span><strong className="font-medium text-navy-950">{a.type.replace(/_/g, " ").toLowerCase()}</strong>{a.admin ? ` by @${a.admin.username}` : ""}{a.note ? ` · ${a.note}` : ""}</span>
                <span className="text-xs text-slate-400">{formatDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
