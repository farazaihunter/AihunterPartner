import { NextResponse } from "next/server";
import { apiUser, route } from "@/server/api";
import { getAdminStats } from "@/server/queries";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  await apiUser("admin");
  return NextResponse.json(await getAdminStats());
});
