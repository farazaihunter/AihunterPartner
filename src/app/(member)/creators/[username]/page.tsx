import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { prisma } from "@/lib/db";
import { canViewProfile, isAdmin } from "@/lib/access";
import { categoryLabel } from "@/lib/categories";
import { formatDate, formatNumber, timeAgo } from "@/lib/format";
import { Avatar, Card, EmptyState, GroupBadge, PageHeader } from "@/components/ui";
import { ReportButton } from "@/components/feed/ReportButton";

export default async function CreatorPage({ params }: { params: Promise<{ username: string }> }) {
  const viewer = await requireCommunityMember();
  const { username } = await params;
  const creator = await prisma.user.findUnique({ where: { username: username.toLowerCase() }, include: { verification: true } });
  if (!creator || !canViewProfile(viewer, creator)) notFound();
  const posts = await prisma.post.findMany({ where: { authorId: creator.id, removed: false }, orderBy: { createdAt: "desc" }, take: 10 });
  const showMetrics = creator.showMetrics || isAdmin(viewer) || viewer.id === creator.id;

  return (
    <div className="space-y-6">
      <PageHeader title={creator.displayName} description={`@${creator.username}`} action={viewer.id !== creator.id ? <ReportButton targetType="USER" targetId={creator.id} label="Report member" /> : undefined} />
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row">
          <Avatar src={creator.avatarUrl} name={creator.displayName} size={80} />
          <div className="flex-1">
            <p className="text-navy-900">{creator.headline || creator.xBio || "No headline yet."}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <GroupBadge groupId={creator.groupId} />
              {creator.niche && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">{categoryLabel(creator.niche)}</span>}
            </div>
            <a href={`https://x.com/${creator.username}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
              View on X <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
          <dl className="grid grid-cols-3 gap-3 sm:w-80">
            {[
              ["Followers", showMetrics ? formatNumber(creator.verification?.followersCount) : "Hidden"],
              ["Avg views", showMetrics ? formatNumber(creator.verification?.avgViewsLast5) : "Hidden"],
              ["Member since", formatDate(creator.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl bg-slate-50 p-3 text-center">
                <dd className="text-sm font-semibold text-navy-950">{v}</dd>
                <dt className="text-[11px] text-slate-500">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </Card>
      <Card className="p-6">
        <h2 className="mb-3 font-semibold text-navy-950">Shared posts</h2>
        {posts.length === 0 ? (
          <EmptyState title="No shared posts yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {posts.map((p) => (
              <li key={p.id} className="py-3">
                <p className="text-sm text-navy-900">{p.content}</p>
                <div className="mt-1 flex gap-3 text-xs text-slate-500">
                  <span>{timeAgo(p.createdAt)}</span>
                  <a href={p.xUrl} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">Open on X</a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
