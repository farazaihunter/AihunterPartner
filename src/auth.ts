import NextAuth, { AuthError, type DefaultSession } from "next-auth";
import type { Provider } from "next-auth/providers";
import Twitter from "next-auth/providers/twitter";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/db";
import { isTestAuthEnabled } from "@/lib/test-auth";
import { testLoginSchema } from "@/lib/validation";
import { buildTestSnapshot } from "@/lib/test-x-provider";
import { describeXError, fetchSnapshotWithUserToken, snapshotFromBasicProfile } from "@/lib/x-api";
import { applySnapshot } from "@/server/verification";

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}

const REFRESH_ON_SIGN_IN_MS = 12 * 3600_000;

class SuspendedError extends AuthError {
  static type = "AccessDenied" as const;
}

function buildProviders(): Provider[] {
  const providers: Provider[] = [
    // X OAuth 2.0 (PKCE). We only ever receive an access token: X passwords never touch this app.
    Twitter({
      clientId: process.env.X_CLIENT_ID,
      clientSecret: process.env.X_CLIENT_SECRET,
      authorization: { url: "https://x.com/i/oauth2/authorize", params: { scope: "users.read tweet.read offline.access" } },
    }),
  ];

  if (isTestAuthEnabled()) {
    providers.push(
      Credentials({
        id: "test-login",
        name: "Test X account",
        credentials: { username: {}, followers: {}, accountAgeDays: {}, avgViews: {}, isProtected: {} },
        async authorize(raw) {
          if (!isTestAuthEnabled()) return null; // re-checked at call time
          const parsed = testLoginSchema.safeParse(raw);
          if (!parsed.success) return null;
          const snapshot = buildTestSnapshot(parsed.data);
          const existing = await prisma.user.findUnique({ where: { xUserId: snapshot.xUserId } });
          if (existing?.status === "SUSPENDED") throw new SuspendedError();
          const user = await applySnapshot(snapshot, { source: "test" });
          return { id: user.id, name: user.displayName };
        },
      }),
    );
  }
  return providers;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 30 * 24 * 3600, updateAge: 24 * 3600 },
  pages: { signIn: "/login", error: "/login" },
  providers: buildProviders(),
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "twitter") return true;
      const xUserId = account.providerAccountId;
      const existing = await prisma.user.findUnique({ where: { xUserId } });
      if (existing?.status === "SUSPENDED") return "/login?error=suspended";

      const stale = !existing || existing.verificationStatus !== "APPROVED" || !existing.lastVerifiedAt || Date.now() - existing.lastVerifiedAt.getTime() > REFRESH_ON_SIGN_IN_MS;
      if (!stale) return true;

      try {
        const snapshot = await fetchSnapshotWithUserToken(account.access_token ?? "");
        await applySnapshot(snapshot, { source: "x_oauth" });
      } catch (e) {
        // Keep a known member's last verified data; a brand-new member goes to admin review.
        if (!existing) {
          const data = (profile as { data?: { username?: string; name?: string; profile_image_url?: string } } | undefined)?.data;
          const basic = snapshotFromBasicProfile({ id: xUserId, username: data?.username ?? `x_${xUserId}`, name: data?.name, image: data?.profile_image_url ?? null }, describeXError(e));
          await applySnapshot(basic, { source: "x_oauth" });
        }
      }
      return true;
    },
    async jwt({ token, account, user }) {
      if (account) {
        if (account.provider === "twitter") {
          const dbUser = await prisma.user.findUnique({ where: { xUserId: account.providerAccountId }, select: { id: true } });
          token.uid = dbUser?.id;
        } else {
          token.uid = user?.id;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
});
