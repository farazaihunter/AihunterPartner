import { NextResponse } from "next/server";
import { apiUser, readJson, route } from "@/server/api";
import { prisma } from "@/lib/db";
import { markNotificationsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const user = await apiUser("any");
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return NextResponse.json({ items, unread });
});

export const PATCH = route(async (req) => {
  const user = await apiUser("any");
  const input = await readJson(req, markNotificationsSchema);
  await prisma.notification.updateMany({ where: { userId: user.id, readAt: null, ...(input.all ? {} : { id: { in: input.ids ?? [] } }) }, data: { readAt: new Date() } });
  return NextResponse.json({ unread: await prisma.notification.count({ where: { userId: user.id, readAt: null } }) });
});
