import { NextResponse } from "next/server";
import { apiUser, route } from "@/server/api";
import { removeComment } from "@/server/content";

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await apiUser("community");
  await removeComment(user, (await params).id);
  return NextResponse.json({ ok: true });
});
