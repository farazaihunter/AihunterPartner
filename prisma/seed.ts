// Seeds only the four membership groups. No fake members: production data comes from real sign-ups.
import { PrismaClient } from "@prisma/client";
import { GROUPS } from "../src/lib/groups";

const prisma = new PrismaClient();

async function main() {
  for (const g of GROUPS) {
    const data = { slug: g.slug, name: g.name, minFollowers: g.minFollowers, maxFollowers: g.maxFollowers, description: g.description, guidelines: g.guidelines };
    await prisma.membershipGroup.upsert({ where: { id: g.id }, create: { id: g.id, ...data }, update: data });
  }
  console.log(`Seeded ${GROUPS.length} membership groups`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
