import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { canAccessAdmin, canAccessCommunity } from "@/lib/access";

/** The signed-in member, loaded fresh from the database on every request (role, status, group). */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return prisma.user.findUnique({ where: { id }, include: { group: true, verification: true } });
});

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.status === "SUSPENDED") redirect("/login?error=suspended");
  return user;
}

/** Approved members and admins only; others land on their dashboard with the status explained. */
export async function requireCommunityMember(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!canAccessCommunity(user)) redirect("/dashboard?locked=1");
  return user;
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!canAccessAdmin(user)) notFound();
  return user;
}
