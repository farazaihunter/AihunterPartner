import { NextResponse } from "next/server";
import { apiUser, readJson, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { createPost } from "@/server/content";
import { getFeed } from "@/server/queries";
import { createPostSchema, feedQuerySchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  await apiUser("community");
  const filters = feedQuerySchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json(await getFeed(filters));
});

export const POST = route(async (req) => {
  const user = await apiUser("community");
  const input = await readJson(req, createPostSchema);
  await enforceRateLimit(user.id, "post");
  const post = await createPost(user, input);
  return NextResponse.json({ post }, { status: 201 });
});
