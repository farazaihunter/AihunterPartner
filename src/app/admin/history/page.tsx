import Link from "next/link";
import { prisma } from "@/lib/db";
import { getGroup } from "@/lib/groups";
import { formatDate, formatNumber } from "@/lib/format";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";

export const metadata = { title: "Verification history" };

export default async function AdminHistory() {
  const [history, actions] = await Promise.all([
    prisma.verificationHistory.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { id: true, username: true } }, actor: { select: { username: true } } } }),
    prisma.adminAction.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { admin: { select: { username: true } }, targetUser: { select: { id: true, username: true } } } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader title="Verification history" description="Every automatic check, re-verification, admin decision and group change." />
      {history.length === 0 ? (
        <EmptyState title="No verification events yet" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="min-w-full text-sm" data-testid="history-table">
            <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
              <tr className="border-b border-slate-100">
                {["Member", "Event", "Result", "Group", "Followers", "When"].map((h) => (
                  <th key={h} className="px-5 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="px-5 py-3"><Link href={`/admin/members/${h.user.id}`} className="font-medium text-navy-950 hover:underline">@{h.user.username}</Link></td>
                  <td className="px-5 py-3 text-slate-600">{h.trigger.replace(/_/g, " ").toLowerCase()}{h.actor ? ` · @${h.actor.username}` : ""}</td>
                  <td className="px-5 py-3"><StatusBadge status={h.status} /></td>
                  <td className="px-5 py-3 text-slate-600">{h.groupId ? getGroup(h.groupId)?.name.replace(" Creators", "") : "—"}</td>
                  <td className="px-5 py-3 text-slate-600">{formatNumber(h.followersCount)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-400">{formatDate(h.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      <Card className="p-6">
        <h2 className="mb-3 font-semibold text-navy-950">Admin activity log</h2>
        {actions.length === 0 ? (
          <p className="text-sm text-slate-500">No admin actions yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {actions.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 py-2 text-sm">
                <span className="text-navy-900">
                  <strong className="font-medium">@{a.admin?.username ?? "system"}</strong> {a.type.replace(/_/g, " ").toLowerCase()}
                  {a.targetUser && (
                    <>
                      {" · "}
                      <Link href={`/admin/members/${a.targetUser.id}`} className="text-accent hover:underline">@{a.targetUser.username}</Link>
                    </>
                  )}
                </span>
                <span className="whitespace-nowrap text-xs text-slate-400">{formatDate(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
