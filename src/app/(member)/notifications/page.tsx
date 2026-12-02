import Link from "next/link";
import { Bell } from "lucide-react";
import { requireUser } from "@/server/session";
import { prisma } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { MarkAllRead } from "@/components/forms/MarkAllRead";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Notifications" description="Updates arrive in near real time." action={<MarkAllRead disabled={unread === 0} />} />
      {items.length === 0 ? (
        <EmptyState icon={<Bell className="h-6 w-6" />} title="No notifications yet" description="Membership updates, feedback on your posts and replies show up here." />
      ) : (
        <Card className="divide-y divide-slate-100">
          {items.map((n) => {
            const inner = (
              <div className="flex gap-3 px-5 py-4" data-testid="notification">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.readAt ? "bg-slate-200" : "bg-accent"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${n.readAt ? "text-navy-800" : "font-semibold text-navy-950"}`}>{n.title}</p>
                  <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{timeAgo(n.createdAt)}</p>
                </div>
              </div>
            );
            return n.link ? (
              <Link key={n.id} href={n.link} className="block hover:bg-slate-50">{inner}</Link>
            ) : (
              <div key={n.id}>{inner}</div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
