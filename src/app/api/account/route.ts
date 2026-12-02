import { NextResponse } from "next/server";
import { apiUser, readJson, route, ApiError } from "@/server/api";
import { prisma } from "@/lib/db";
import { deleteAccountSchema } from "@/lib/validation";

/**
 * Permanently deletes the member and everything they created (posts, comments,
 * discussions, notifications, verification data). Audit rows keep no personal link.
 */
export const DELETE = route(async (req) => {
  const user = await apiUser("any");
  const { confirmUsername } = await readJson(req, deleteAccountSchema);
  if (confirmUsername.replace(/^@/, "").toLowerCase() !== user.username) throw new ApiError(422, "Type your X username exactly to confirm.");
  if (user.role === "ADMIN") {
    const otherAdmins = await prisma.user.count({ where: { role: "ADMIN", status: "ACTIVE", id: { not: user.id } } });
    if (otherAdmins === 0) throw new ApiError(422, "You are the only admin. Add another admin before deleting your account.");
  }
  await prisma.user.delete({ where: { id: user.id } });
  return NextResponse.json({ ok: true });
});
