import { NextResponse } from "next/server";
import { apiUser, readJson, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { performUserAction } from "@/server/admin";
import { adminUserActionSchema } from "@/lib/validation";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const admin = await apiUser("admin");
  const input = await readJson(req, adminUserActionSchema);
  await enforceRateLimit(admin.id, "admin");
  const user = await performUserAction(admin, (await params).id, input);
  return NextResponse.json({ user: user && { id: user.id, verificationStatus: user.verificationStatus, status: user.status, groupId: user.groupId, groupOverride: user.groupOverride } });
});
