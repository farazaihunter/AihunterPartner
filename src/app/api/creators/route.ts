import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser, route } from "@/server/api";
import { getCreators } from "@/server/queries";
import { CATEGORY_VALUES } from "@/lib/categories";
import { isAdmin } from "@/lib/access";

export const dynamic = "force-dynamic";

const schema = z.object({ q: z.string().trim().max(50).optional(), group: z.coerce.number().int().min(1).max(4).optional(), niche: z.enum(CATEGORY_VALUES).optional() });

export const GET = route(async (req) => {
  const user = await apiUser("community");
  const filters = schema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const creators = await getCreators({ ...filters, viewerId: user.id, includeHidden: isAdmin(user) });
  return NextResponse.json({
    creators: creators.map((c) => ({
      id: c.id,
      username: c.username,
      displayName: c.displayName,
      avatarUrl: c.avatarUrl,
      headline: c.headline,
      niche: c.niche,
      group: c.group ? { id: c.group.id, name: c.group.name } : null,
      metrics: c.showMetrics || c.id === user.id || isAdmin(user) ? { followers: c.verification?.followersCount ?? null, avgViews: c.verification?.avgViewsLast5 ?? null } : null,
    })),
  });
});
