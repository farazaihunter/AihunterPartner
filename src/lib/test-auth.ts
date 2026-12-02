// Guard for the fake X sign-in used by the end-to-end tests.
// The test provider exists only when explicitly requested (NODE_ENV=test or E2E_TEST_AUTH=1)
// AND the app is clearly not a production deployment: never on Vercel, never with
// APP_ENV=production, and only against a database on localhost.

type Env = Record<string, string | undefined>;

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "postgres"]);

export function isLocalDatabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function isTestAuthEnabled(env: Env = process.env): boolean {
  const requested = env.NODE_ENV === "test" || env.E2E_TEST_AUTH === "1";
  if (!requested) return false;
  if (env.VERCEL || env.VERCEL_ENV) return false;
  if (env.APP_ENV === "production") return false;
  if (!isLocalDatabaseUrl(env.DATABASE_URL)) return false;
  return true;
}
