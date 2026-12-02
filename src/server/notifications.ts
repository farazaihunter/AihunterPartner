import type { NotificationType, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

type Db = PrismaClient | Prisma.TransactionClient;

export async function notify(userId: string, type: NotificationType, title: string, body: string, link?: string | null, db: Db = prisma): Promise<void> {
  await db.notification.create({ data: { userId, type, title, body, link: link ?? null } });
}

export async function unreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, readAt: null } });
}
