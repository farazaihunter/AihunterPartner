import { NextResponse } from "next/server";
import { apiUser, route } from "@/server/api";
import { removePost } from "@/server/content";

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await apiUser("community");
  await removePost(user, (await params).id);
  return NextResponse.json({ ok: true });
});
