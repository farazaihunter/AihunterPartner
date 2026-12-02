import Link from "next/link";
import { Newspaper } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { getFeed } from "@/server/queries";
import { isAdmin } from "@/lib/access";
import { feedQuerySchema } from "@/lib/validation";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { FilterBar } from "@/components/FilterBar";
import { PostCard } from "@/components/feed/PostCard";
import { PostComposer } from "@/components/feed/PostComposer";

export const metadata = { title: "Community Feed" };

export default async function FeedPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireCommunityMember();
  const sp = await searchParams;
  const parsed = feedQuerySchema.safeParse(Object.fromEntries(Object.entries(sp).filter(([, v]) => v)));
  const filters = parsed.success ? parsed.data : {};
  const { items, nextCursor } = await getFeed(filters);
  const filtered = !!(filters.q || filters.group || filters.category);
  const nextParams = new URLSearchParams(
    Object.entries({ ...filters, cursor: nextCursor ?? "" })
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  );

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Community Feed" description="Posts shared by verified members across all groups. Give feedback if it helps; nothing here is ever required in return." />
      {user.verificationStatus === "APPROVED" && <PostComposer username={user.username} />}
      <FilterBar action="/feed" q={filters.q} group={filters.group} category={filters.category} />
      {items.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-6 w-6" />}
          title={filtered ? "No posts match these filters" : "No posts yet"}
          description={filtered ? "Try another username, group or category." : "Share one of your X posts to start the conversation."}
          action={filtered ? <ButtonLink href="/feed" variant="secondary" size="sm">Clear filters</ButtonLink> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {items.map((p) => (
            <PostCard key={p.id} post={p} viewerId={user.id} canModerate={isAdmin(user)} highlight={sp.post === p.id} />
          ))}
          {nextCursor && (
            <div className="flex justify-center pt-2">
              <Link href={`/feed?${nextParams}`} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-navy-800 shadow-sm hover:bg-slate-50">Load older posts</Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
