import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { prisma } from "@/lib/db";
import { canRemoveContent, canViewGroup, isAdmin } from "@/lib/access";
import { getGroup } from "@/lib/groups";
import { formatDate } from "@/lib/format";
import { Avatar, Card } from "@/components/ui";
import { Comments } from "@/components/feed/Comments";
import { DeleteButton } from "@/components/feed/DeleteButton";
import { ReportButton } from "@/components/feed/ReportButton";

export default async function DiscussionPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireCommunityMember();
  const { id } = await params;
  const d = await prisma.discussion.findUnique({
    where: { id },
    include: { author: { select: { id: true, username: true, displayName: true, avatarUrl: true } }, _count: { select: { comments: { where: { removed: false } } } } },
  });
  if (!d || d.removed || !canViewGroup(user, d.groupId)) notFound();
  const group = getGroup(d.groupId)!;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/groups/${group.slug}?tab=${d.kind === "INTRODUCTION" ? "introductions" : "discussions"}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-navy-900">
        <ArrowLeft className="h-4 w-4" /> {group.name}
      </Link>
      <Card className="p-6">
        <div className="flex items-start gap-3">
          <Avatar src={d.author.avatarUrl} name={d.author.displayName} size={44} />
          <div className="flex-1">
            <h1 className="text-xl font-semibold text-navy-950">{d.title}</h1>
            <p className="text-sm text-slate-500">@{d.author.username} · {formatDate(d.createdAt)}</p>
          </div>
          <div className="flex items-center gap-1">
            {canRemoveContent(user, d.author.id) && <DeleteButton url={`/api/discussions/${d.id}`} redirectTo={`/groups/${group.slug}`} confirmText="Delete this discussion?" />}
            {d.author.id !== user.id && <ReportButton targetType="DISCUSSION" targetId={d.id} />}
          </div>
        </div>
        <p className="mt-4 whitespace-pre-wrap leading-relaxed text-navy-900">{d.body}</p>
        <div className="mt-5 border-t border-slate-100 pt-4">
          <Comments discussionId={d.id} count={d._count.comments} viewerId={user.id} canModerate={isAdmin(user)} defaultOpen />
        </div>
      </Card>
    </div>
  );
}
