import { prisma } from "@/lib/db";
import { GROUPS } from "@/lib/groups";

export const hasDb = !!process.env.DATABASE_URL;

export async function resetDb() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE "RateLimitHit","AdminAction","Report","Notification","Comment","Discussion","Post","VerificationHistory","XAccountVerification","User" RESTART IDENTITY CASCADE`,
  );
  for (const g of GROUPS) {
    const data = { slug: g.slug, name: g.name, minFollowers: g.minFollowers, maxFollowers: g.maxFollowers, description: g.description, guidelines: g.guidelines };
    await prisma.membershipGroup.upsert({ where: { id: g.id }, create: { id: g.id, ...data }, update: data });
  }
}
