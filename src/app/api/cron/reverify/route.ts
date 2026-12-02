// Periodic re-verification. Called by Vercel Cron (GET with "Authorization: Bearer $CRON_SECRET")
// or manually by an admin from the dashboard (POST with a session).
import { NextResponse } from "next/server";
import { route, ApiError } from "@/server/api";
import { getCurrentUser } from "@/server/session";
import { canAccessAdmin } from "@/lib/access";
import { runReverification } from "@/server/verification";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

async function authorize(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return;
  if (canAccessAdmin(await getCurrentUser())) return;
  throw new ApiError(401, "Unauthorized");
}

async function handle(req: Request) {
  await authorize(req);
  if (!process.env.X_BEARER_TOKEN) {
    return NextResponse.json({ checked: 0, skipped: true, reason: "X_BEARER_TOKEN is not configured; re-verification is admin-assisted" });
  }
  const result = await runReverification({ olderThanDays: 7, limit: 50 });
  return NextResponse.json({ checked: result.checked, succeeded: result.succeeded, failed: result.failed });
}

export const GET = route(handle);
export const POST = route(handle);
