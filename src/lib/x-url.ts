// Parses links to X posts: https://x.com/<user>/status/<id> (twitter.com and mobile hosts too).
const HOSTS = new Set(["x.com", "www.x.com", "mobile.x.com", "twitter.com", "www.twitter.com", "mobile.twitter.com"]);

export type ParsedXPost = { username: string | null; postId: string; canonicalUrl: string };

export function parseXPostUrl(input: string): ParsedXPost | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!HOSTS.has(url.hostname.toLowerCase())) return null;
  const parts = url.pathname.split("/").filter(Boolean);
  let username: string | null = null;
  let id: string | undefined;
  if (parts[0] === "i" && parts[1] === "web" && parts[2] === "status") id = parts[3];
  else if (parts[0] === "i" && parts[1] === "status") id = parts[2];
  else if (parts.length >= 3 && (parts[1] === "status" || parts[1] === "statuses")) {
    username = parts[0];
    id = parts[2];
  }
  if (!id || !/^\d{1,25}$/.test(id)) return null;
  if (username !== null && !/^[A-Za-z0-9_]{1,15}$/.test(username)) return null;
  const canonicalUrl = username ? `https://x.com/${username}/status/${id}` : `https://x.com/i/web/status/${id}`;
  return { username, postId: id, canonicalUrl };
}
