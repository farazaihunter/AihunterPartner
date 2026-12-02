import { ExternalLink, Lock } from "lucide-react";
import { requireUser } from "@/server/session";
import { prisma } from "@/lib/db";
import { getGroup } from "@/lib/groups";
import type { CheckResult } from "@/lib/eligibility";
import { formatDate, formatNumber, timeAgo } from "@/lib/format";
import { Avatar, Card, GroupBadge, PageHeader, StatusBadge } from "@/components/ui";
import { VerificationChecks } from "@/components/VerificationChecks";
import { ProfileForm } from "@/components/forms/ProfileForm";
import { RefreshVerification } from "@/components/forms/RefreshVerification";

export const metadata = { title: "My Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const v = user.verification;
  const history = await prisma.verificationHistory.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 });
  const metrics = [
    ["Followers", formatNumber(v?.followersCount)],
    ["Following", formatNumber(v?.followingCount)],
    ["Posts", formatNumber(v?.tweetCount)],
    ["Avg views, last 5 posts", formatNumber(v?.avgViewsLast5)],
    ["Account created", formatDate(v?.accountCreatedAt)],
    ["Visibility", v?.isProtected == null ? "—" : v.isProtected ? "Protected" : "Public"],
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile" description="Your public profile in the network. Verified X metrics are read from X and can't be edited." />
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Avatar src={user.avatarUrl} name={user.displayName} size={72} />
          <div className="flex-1">
            <h2 className="text-xl font-semibold text-navy-950">{user.displayName}</h2>
            <a href={`https://x.com/${user.username}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
              @{user.username} <ExternalLink className="h-3.5 w-3.5" />
            </a>
            {user.xBio && <p className="mt-2 max-w-2xl text-sm text-slate-600">{user.xBio}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <StatusBadge status={user.verificationStatus} />
              <GroupBadge groupId={user.groupId} />
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 font-semibold text-navy-950"><Lock className="h-4 w-4 text-navy-400" /> Verified X metrics</h2>
              <p className="text-sm text-slate-500">Last checked {v ? timeAgo(v.checkedAt) : "never"}. Read-only.</p>
            </div>
            <RefreshVerification />
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="verified-metrics">
            {metrics.map(([k, val]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3">
                <dt className="text-xs text-slate-500">{k}</dt>
                <dd className="mt-1 font-semibold text-navy-950">{val}</dd>
              </div>
            ))}
          </dl>
          {v && <div className="mt-4"><VerificationChecks checks={(v.checks as CheckResult[]) ?? []} /></div>}
        </Card>
        <Card className="p-6 lg:col-span-2">
          <h2 className="mb-4 font-semibold text-navy-950">Edit profile</h2>
          <ProfileForm headline={user.headline} niche={user.niche} />
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-3 font-semibold text-navy-950">Verification history</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No verification events yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <StatusBadge status={h.status} />
                  <span className="text-sm text-navy-900">{h.trigger.replace(/_/g, " ").toLowerCase()}</span>
                  {h.groupId && <span className="text-xs text-slate-500">→ {getGroup(h.groupId)?.name}</span>}
                </div>
                <span className="text-xs text-slate-500">{formatDate(h.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
