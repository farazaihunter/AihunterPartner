import { NextResponse } from "next/server";
import { apiUser, route } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { reverifyUser } from "@/server/verification";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await apiUser("any");
  const history = await prisma.verificationHistory.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20 });
  return NextResponse.json({ status: user.verificationStatus, groupId: user.groupId, verification: user.verification, history });
});

/** Member-initiated refresh of their verified metrics (uses X_BEARER_TOKEN). */
export const POST = route(async () => {
  const user = await apiUser("any");
  await enforceRateLimit(user.id, "verification");
  const outcome = await reverifyUser(user.id);
  if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: 422 });
  return NextResponse.json(outcome);
});
