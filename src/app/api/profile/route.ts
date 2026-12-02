import { NextResponse } from "next/server";
import { apiUser, readJson, route, ApiError } from "@/server/api";
import { enforceRateLimit } from "@/server/rate-limit-store";
import { prisma } from "@/lib/db";
import { checkSpam } from "@/lib/spam";
import { updateProfileSchema } from "@/lib/validation";

/** Only member-editable fields. Verified X metrics are rejected by the strict schema. */
export const PATCH = route(async (req) => {
  const user = await apiUser("any");
  const input = await readJson(req, updateProfileSchema);
  await enforceRateLimit(user.id, "profile");
  if (input.headline) {
    const verdict = checkSpam(input.headline, { maxLinks: 1 });
    if (!verdict.ok) throw new ApiError(422, verdict.reason);
  }
  const updated = await prisma.user.update({ where: { id: user.id }, data: input, select: { headline: true, niche: true, showInDirectory: true, showMetrics: true } });
  return NextResponse.json({ profile: updated });
});
