import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Users } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { prisma } from "@/lib/db";
import { isAdmin } from "@/lib/access";
import { GROUPS, getGroup, groupRangeLabel } from "@/lib/groups";
import { Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "My Group" };

export default async function MyGroupPage() {
  const user = await requireCommunityMember();
  if (!isAdmin(user)) {
    const g = getGroup(user.groupId);
    if (!g) return <EmptyState title="No group assigned yet" description="An admin will assign your group shortly." />;
    redirect(`/groups/${g.slug}`);
  }
  const counts = await prisma.user.groupBy({ by: ["groupId"], where: { status: "ACTIVE", verificationStatus: "APPROVED" }, _count: { _all: true } });
  return (
    <div>
      <PageHeader title="Group communities" description="As an admin you can open and moderate every group." />
      <div className="grid gap-4 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <Link key={g.id} href={`/groups/${g.slug}`}>
            <Card className="p-6 transition hover:shadow-lift">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-accent">Group {g.id}</span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-lg font-semibold text-navy-950">{g.name}</p>
              <p className="text-sm text-slate-500">{groupRangeLabel(g)}</p>
              <p className="mt-3 inline-flex items-center gap-1 text-sm text-navy-800">
                <Users className="h-4 w-4" /> {counts.find((c) => c.groupId === g.id)?._count._all ?? 0} members
              </p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
