import { NextResponse } from "next/server";
import { apiUser, readJson, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { createReport } from "@/server/content";
import { createReportSchema } from "@/lib/validation";

export const POST = route(async (req) => {
  const user = await apiUser("community");
  const input = await readJson(req, createReportSchema);
  await enforceRateLimit(user.id, "report");
  const report = await createReport(user, input);
  return NextResponse.json({ report: { id: report.id, status: report.status } }, { status: 201 });
});
