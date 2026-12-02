import { Compass } from "lucide-react";
import { requireCommunityMember } from "@/server/session";
import { getCreators } from "@/server/queries";
import { isAdmin } from "@/lib/access";
import { CATEGORY_VALUES, type CategoryValue } from "@/lib/categories";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { CreatorCard } from "@/components/CreatorCard";
import { FilterBar } from "@/components/FilterBar";

export const metadata = { title: "Discover Creators" };

export default async function DiscoverPage({ searchParams }: { searchParams: Promise<{ q?: string; group?: string; niche?: string }> }) {
  const user = await requireCommunityMember();
  const sp = await searchParams;
  const group = Number(sp.group) >= 1 && Number(sp.group) <= 4 ? Number(sp.group) : undefined;
  const niche = CATEGORY_VALUES.includes(sp.niche as CategoryValue) ? (sp.niche as CategoryValue) : undefined;
  const q = sp.q?.slice(0, 50) || undefined;
  const admin = isAdmin(user);
  const creators = await getCreators({ q, group, niche, viewerId: user.id, includeHidden: admin });
  const filtered = !!(q || group || niche);

  return (
    <div>
      <PageHeader title="Discover Creators" description="Verified members across the network. Members can hide themselves or their metrics in Settings." />
      <FilterBar action="/discover" q={q} group={group} category={niche} categoryParam="niche" categoryLabel="All topics" />
      {creators.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-6 w-6" />}
          title="No creators found"
          description={filtered ? "Try a different search or clear the filters." : "Approved members will appear here."}
          action={filtered ? <ButtonLink href="/discover" variant="secondary" size="sm">Clear filters</ButtonLink> : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {creators.map((c) => (
            <CreatorCard
              key={c.id}
              c={{
                id: c.id,
                username: c.username,
                displayName: c.displayName,
                avatarUrl: c.avatarUrl,
                headline: c.headline,
                niche: c.niche,
                groupId: c.groupId,
                followers: c.verification?.followersCount ?? null,
                avgViews: c.verification?.avgViewsLast5 ?? null,
                showMetrics: c.showMetrics || admin || c.id === user.id,
                posts: c._count.posts,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
