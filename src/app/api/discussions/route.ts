import { NextResponse } from "next/server";
import { apiUser, readJson, route, ApiError } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { createDiscussion } from "@/server/content";
import { getDiscussions } from "@/server/queries";
import { createDiscussionSchema } from "@/lib/validation";
import { canViewGroup } from "@/lib/access";

export const dynamic = "force-dynamic";

export const GET = route(async (req) => {
  const user = await apiUser("community");
  const sp = new URL(req.url).searchParams;
  const groupId = Number(sp.get("groupId"));
  const kind = sp.get("kind") === "INTRODUCTION" ? "INTRODUCTION" : "DISCUSSION";
  if (!canViewGroup(user, groupId)) throw new ApiError(403, "You can only view your own group.");
  return NextResponse.json({ discussions: await getDiscussions(groupId, kind) });
});

export const POST = route(async (req) => {
  const user = await apiUser("community");
  const input = await readJson(req, createDiscussionSchema);
  await enforceRateLimit(user.id, "discussion");
  const discussion = await createDiscussion(user, input);
  return NextResponse.json({ discussion }, { status: 201 });
});
