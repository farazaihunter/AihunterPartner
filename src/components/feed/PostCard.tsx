import Link from "next/link";
import { ExternalLink, Eye, Heart, Repeat2 } from "lucide-react";
import { categoryLabel } from "@/lib/categories";
import { compactNumber, formatDate, timeAgo } from "@/lib/format";
import type { FeedItem } from "@/server/queries";
import { Avatar, Card, GroupBadge } from "../ui";
import { Comments } from "./Comments";
import { DeleteButton } from "./DeleteButton";
import { ReportButton } from "./ReportButton";

type Metrics = { impressions?: number | null; likes?: number | null; reposts?: number | null; replies?: number | null } | null;

export function PostCard({ post, viewerId, canModerate, highlight }: { post: FeedItem; viewerId: string; canModerate: boolean; highlight?: boolean }) {
  const m = post.metrics as Metrics;
  const own = post.authorId === viewerId;
  return (
    <Card className={`p-5 ${highlight ? "ring-2 ring-accent/40" : ""}`} data-testid="post-card">
      <div className="flex items-start gap-3">
        <Avatar src={post.author.avatarUrl} name={post.author.displayName} size={44} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Link href={`/creators/${post.author.username}`} className="font-semibold text-navy-950 hover:underline">{post.author.displayName}</Link>
            <span className="text-sm text-slate-500">@{post.author.username}</span>
            <span className="text-sm text-slate-400" title={formatDate(post.createdAt)}>· {timeAgo(post.createdAt)}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <GroupBadge groupId={post.groupId} />
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">{categoryLabel(post.category)}</span>
          </div>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-navy-900">{post.content}</p>
      <a href={post.xUrl} target="_blank" rel="noopener noreferrer" className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-navy-800 transition hover:border-accent/40 hover:bg-accent-soft">
        <span className="truncate">{post.xUrl.replace("https://", "")}</span>
        <ExternalLink className="h-4 w-4 shrink-0" />
      </a>
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
        {m ? (
          <>
            <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {compactNumber(m.impressions)} views</span>
            <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5" /> {compactNumber(m.likes)}</span>
            <span className="inline-flex items-center gap-1"><Repeat2 className="h-3.5 w-3.5" /> {compactNumber(m.reposts)}</span>
          </>
        ) : (
          <span>Post metrics unavailable</span>
        )}
      </div>
      <div className="mt-3 flex items-start justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex-1">
          <Comments postId={post.id} count={post._count.comments} viewerId={viewerId} canModerate={canModerate} defaultOpen={highlight} />
        </div>
        <div className="flex items-center gap-1">
          {(own || canModerate) && <DeleteButton url={`/api/feed/${post.id}`} label={own ? "Delete" : "Remove"} confirmText="Remove this post from the feed?" />}
          {!own && <ReportButton targetType="POST" targetId={post.id} />}
        </div>
      </div>
    </Card>
  );
}
