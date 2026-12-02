// Lightweight spam and engagement-bait detection for posts, comments and discussions.
// The network forbids engagement exchanges, so reciprocity bait is rejected outright.

const ENGAGEMENT_BAIT: RegExp[] = [
  /\bf4f\b/i,
  /\bl4l\b/i,
  /\bfollow\s*(4|for)\s*follow\b/i,
  /\blike\s*(4|for)\s*like\b/i,
  /\b(rt|repost|retweet)\s*(4|for)\s*(rt|repost|retweet)\b/i,
  /\bfollow\s*back\b/i,
  /\bfollow\s*train\b/i,
  /\bengagement\s*(pod|group|exchange|train)\b/i,
  /\bsub\s*4\s*sub\b/i,
  /\b(like|repost|retweet|bookmark|follow)\s+(mine|me)\s+(and|&)\s+i('| wi)ll\b/i,
  /\bdrop\s+your\s+(handle|link)s?\s+(and|&)\s+i('| wi)ll\s+(follow|like|repost)/i,
];

const SCAM: RegExp[] = [
  /\b(free|cheap)\s+(followers|likes|views)\b/i,
  /\bbuy\s+(followers|likes|views|retweets)\b/i,
  /\bguaranteed\s+(followers|growth|views)\b/i,
  /\bcrypto\s+giveaway\b/i,
  /\bdm\s+me\s+for\s+(promo|paid\s+promotion)\b/i,
];

export type SpamVerdict = { ok: true } | { ok: false; reason: string };

export function checkSpam(text: string, opts: { maxLinks?: number } = {}): SpamVerdict {
  const t = text.trim();
  const maxLinks = opts.maxLinks ?? 2;
  if (ENGAGEMENT_BAIT.some((r) => r.test(t))) return { ok: false, reason: "Engagement exchanges (follow/like/repost for reciprocity) are not allowed here." };
  if (SCAM.some((r) => r.test(t))) return { ok: false, reason: "This looks like spam or a scam." };
  const links = t.match(/https?:\/\/\S+/gi) ?? [];
  if (links.length > maxLinks) return { ok: false, reason: `Too many links (max ${maxLinks}).` };
  if (/(.)\1{9,}/u.test(t)) return { ok: false, reason: "Please avoid repeated characters." };
  const letters = t.replace(/[^a-zA-Z]/g, "");
  if (letters.length >= 30 && letters === letters.toUpperCase()) return { ok: false, reason: "Please avoid writing in all caps." };
  const words = t.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length >= 12 && new Set(words).size / words.length < 0.3) return { ok: false, reason: "Repetitive content looks like spam." };
  return { ok: true };
}

/** Normalised fingerprint used to block the same text being posted repeatedly. */
export function contentFingerprint(text: string): string {
  return text.toLowerCase().replace(/https?:\/\/\S+/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
