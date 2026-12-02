import Link from "next/link";
import { Flag } from "lucide-react";
import { prisma } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Badge, Card, EmptyState, PageHeader, cn } from "@/components/ui";
import { ReportActions } from "@/components/admin/ReportActions";

export const metadata = { title: "Reports" };

export default async function AdminReports({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: raw } = await searchParams;
  const status = raw === "RESOLVED" || raw === "DISMISSED" ? raw : "OPEN";
  const reports = await prisma.report.findMany({
    where: { status },
    orderBy: { createdAt: status === "OPEN" ? "asc" : "desc" },
    take: 100,
    include: {
      reporter: { select: { username: true } },
      reportedUser: { select: { id: true, username: true } },
      post: { select: { content: true, xUrl: true, removed: true } },
      comment: { select: { body: true, removed: true } },
      discussion: { select: { title: true, body: true, removed: true } },
      resolvedBy: { select: { username: true } },
    },
  });

  return (
    <div>
      <PageHeader title="Reported content" description="Review reported posts, comments, discussions and members." />
      <div className="mb-4 flex gap-1">
        {(["OPEN", "RESOLVED", "DISMISSED"] as const).map((s) => (
          <Link key={s} href={`/admin/reports?status=${s}`} className={cn("rounded-xl px-3 py-2 text-sm font-medium", status === s ? "bg-navy-900 text-white" : "bg-white text-slate-600 shadow-sm")}>
            {s.charAt(0) + s.slice(1).toLowerCase()}
          </Link>
        ))}
      </div>
      {reports.length === 0 ? (
        <EmptyState icon={<Flag className="h-6 w-6" />} title={status === "OPEN" ? "No open reports" : "Nothing here"} description={status === "OPEN" ? "Reports from members appear here." : undefined} />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const content = r.post?.content ?? r.comment?.body ?? (r.discussion ? `${r.discussion.title}: ${r.discussion.body}` : null);
            const removed = r.post?.removed || r.comment?.removed || r.discussion?.removed;
            return (
              <Card key={r.id} className="p-5" data-testid="report">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="red">{r.targetType.toLowerCase()}</Badge>
                      <Badge>{r.reason.replace(/_/g, " ")}</Badge>
                      {removed && <Badge tone="slate">removed</Badge>}
                      <span className="text-xs text-slate-500">by @{r.reporter.username} · {timeAgo(r.createdAt)}</span>
                    </div>
                    {r.reportedUser && (
                      <p className="mt-2 text-sm text-navy-900">
                        Against <Link href={`/admin/members/${r.reportedUser.id}`} className="font-medium text-accent hover:underline">@{r.reportedUser.username}</Link>
                      </p>
                    )}
                    {content && <p className="mt-2 line-clamp-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{content}</p>}
                    {r.details && <p className="mt-2 text-sm text-slate-500">“{r.details}”</p>}
                    {r.resolvedBy && <p className="mt-2 text-xs text-slate-400">Handled by @{r.resolvedBy.username}</p>}
                  </div>
                  {r.status === "OPEN" && <ReportActions reportId={r.id} isUser={r.targetType === "USER"} />}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
