import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { categoryLabel } from "@/lib/categories";
import { compactNumber } from "@/lib/format";
import { Avatar, Card, GroupBadge } from "./ui";

export type CreatorCardData = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  headline: string | null;
  niche: string | null;
  groupId: number | null;
  followers: number | null;
  avgViews: number | null;
  showMetrics: boolean;
  posts: number;
};

export function CreatorCard({ c }: { c: CreatorCardData }) {
  return (
    <Card className="flex flex-col p-5 transition hover:shadow-lift" data-testid="creator-card">
      <div className="flex items-start gap-3">
        <Avatar src={c.avatarUrl} name={c.displayName} size={48} />
        <div className="min-w-0 flex-1">
          <Link href={`/creators/${c.username}`} className="block truncate font-semibold text-navy-950 hover:underline">{c.displayName}</Link>
          <p className="truncate text-sm text-slate-500">@{c.username}</p>
        </div>
        <a href={`https://x.com/${c.username}`} target="_blank" rel="noopener noreferrer" aria-label={`Open @${c.username} on X`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900">
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>
      <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-sm text-slate-600">{c.headline || "No headline yet."}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <GroupBadge groupId={c.groupId} />
        {c.niche && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">{categoryLabel(c.niche)}</span>}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
        <div>
          <p className="text-sm font-semibold text-navy-950">{c.showMetrics ? compactNumber(c.followers) : "Hidden"}</p>
          <p className="text-[11px] text-slate-500">Followers</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-950">{c.showMetrics ? compactNumber(c.avgViews) : "Hidden"}</p>
          <p className="text-[11px] text-slate-500">Avg views</p>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-950">{c.posts}</p>
          <p className="text-[11px] text-slate-500">Shared</p>
        </div>
      </div>
    </Card>
  );
}
