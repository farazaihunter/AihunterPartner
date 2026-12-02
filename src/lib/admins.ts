/** Parses ADMIN_X_USERNAMES ("alice, @Bob") into a lowercase set. */
export function parseAdminUsernames(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((s) => s.trim().replace(/^@/, "").toLowerCase())
      .filter(Boolean),
  );
}

export function isBootstrapAdmin(username: string, raw: string | undefined = process.env.ADMIN_X_USERNAMES): boolean {
  return parseAdminUsernames(raw).has(username.toLowerCase());
}
