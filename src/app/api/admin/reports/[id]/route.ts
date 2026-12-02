import { NextResponse } from "next/server";
import { apiUser, readJson, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { resolveReport } from "@/server/admin";
import { adminReportActionSchema } from "@/lib/validation";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const admin = await apiUser("admin");
  const input = await readJson(req, adminReportActionSchema);
  await enforceRateLimit(admin.id, "admin");
  await resolveReport(admin, (await params).id, input.action, input.note);
  return NextResponse.json({ ok: true });
});
