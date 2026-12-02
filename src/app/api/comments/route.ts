import { NextResponse } from "next/server";
import { z } from "zod";
import { apiUser, readJson, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { createComment, listComments } from "@/server/content";
import { createCommentSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

const listSchema = z
  .object({ postId: z.string().cuid().optional(), discussionId: z.string().cuid().optional() })
  .refine((v) => !!v.postId !== !!v.discussionId, { message: "Pass postId or discussionId" });

export const GET = route(async (req) => {
  const user = await apiUser("community");
  const target = listSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  return NextResponse.json({ comments: await listComments(user, target) });
});

export const POST = route(async (req) => {
  const user = await apiUser("community");
  const input = await readJson(req, createCommentSchema);
  await enforceRateLimit(user.id, "comment");
  const comment = await createComment(user, input);
  return NextResponse.json({ comment }, { status: 201 });
});
