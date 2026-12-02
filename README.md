# AIHunter Partner · X Creator Community & Engagement Network

A private, verified community for X creators. Members sign in with X (OAuth 2.0), are checked
automatically against the eligibility rules, and are placed in one of four groups by follower count.
Each group has its own private community; everyone shares a discovery feed where feedback is
always voluntary (no engagement exchanges, auto reposts or reciprocity rules).

**Stack:** Next.js 15 (App Router) + TypeScript · Tailwind CSS · PostgreSQL via Prisma ·
Auth.js (next-auth v5) with the X OAuth 2.0 provider · Recharts · Vitest · Playwright.

## Quick start

```bash
cp .env.example .env            # fill in the values (see below)
npm install                     # also runs `prisma generate`
npx prisma migrate deploy       # create the tables
npx prisma db seed              # seed the 4 membership groups (no fake members)
npm run dev                     # http://localhost:3000
```

Need a local Postgres? `docker run -d -p 5432:5432 -e POSTGRES_USER=app -e POSTGRES_PASSWORD=app -e POSTGRES_DB=aihunter postgres:16`

## Environment

| Variable | Required | What it does |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Encrypts session cookies (`openssl rand -base64 32`) |
| `AUTH_URL` | prod | Public URL of the app |
| `X_CLIENT_ID`, `X_CLIENT_SECRET` | yes | X OAuth 2.0 app credentials. Callback URL: `<AUTH_URL>/api/auth/callback/twitter` |
| `X_BEARER_TOKEN` | optional | App-only token for periodic re-verification and shared-post metrics |
| `ADMIN_X_USERNAMES` | yes | Comma-separated X handles that become admins on sign-in |
| `CRON_SECRET` | prod | Protects `/api/cron/reverify` (Vercel Cron sends it automatically) |
| `E2E_TEST_AUTH` | tests only | Enables the fake X sign-in. Ignored on Vercel, with `APP_ENV=production`, or when the database is not on localhost |

## How verification works

1. The member signs in with X. We request `users.read tweet.read offline.access` and never see the password.
2. `src/lib/x-api.ts` reads `GET /2/users/me` (followers, following, posts, listed count, `created_at`,
   `protected`) and the latest 5 original posts with `public_metrics.impression_count`.
3. `src/lib/eligibility.ts` runs the five checks:
   - more than 4,000 followers
   - account at least 1 year old
   - average views of the latest 5 posts above 10,000
   - public (not protected) account
   - authenticity / anti-spam heuristics (follow-back farming ratio, too few posts, views far below
     or above the audience size, default avatar, large unlisted accounts)
4. A failed hard rule → **Rejected**. Any missing data or a suspicious signal → **Pending** for admin
   review. Nothing is approved on incomplete data. All passed → **Approved**.
5. Approved members get a group from `src/lib/groups.ts`:
   Group 1 Emerging 4,001–10,000 · Group 2 Growing 10,001–30,000 · Group 3 Established 30,001–80,000 · Group 4 Influential 80,001+.
6. Every check is stored in `XAccountVerification` (latest snapshot) and `VerificationHistory` (audit trail).
   Verified metrics are never editable by members (the profile API rejects them).
7. Re-verification: `/api/cron/reverify` (daily via `vercel.json`, or "Run re-verification" in the admin
   dashboard) re-reads stale members with `X_BEARER_TOKEN` and re-groups them, unless an admin has set a
   manual group override. Admin decisions are sticky: missing data never undoes an admin approval.

### X API plan limits

`impression_count` on other users' posts and app-only lookups depend on your X API tier (Free tier
allows very few reads; Basic or higher is recommended). When the API answers 403 (plan) or 429 (rate
limit), or omits view counts, the member is routed to **admin-assisted verification** instead of
failing: the admin dashboard shows why, and the admin approves with a group. Without
`X_BEARER_TOKEN`, re-verification flags members for manual review.

## Features

- **Member area** (`src/app/(member)/`): Dashboard, My Profile, Discover Creators, Community Feed,
  My Group, Notifications, Settings (privacy toggles, sign-out, account deletion).
- **Group communities** (`/groups/<slug>`): discussions, introductions, shared posts, member list,
  guidelines, report buttons. Members see only their own group; admins see all four.
- **Community feed**: share your own X post links, see creator, group, category, date and available
  metrics; filter by group and category, search by username; optional feedback comments.
- **Admin dashboard** (`/admin`): totals, pending/approved/rejected/suspended queues, per-group counts,
  approve/reject, suspend, remove content, reports review, registration chart, verification history,
  manual group correction, audit log.
- **Notifications**: stored in the database and pushed in near real time over Server-Sent Events
  (`/api/notifications/stream`), with polling fallback.

## Security

RBAC (admin/member, re-checked from the database on every request), duplicate-account protection (one
member per immutable X user id; recycled handles are released), rate limits on every write endpoint
(Postgres-backed), spam and engagement-bait detection, duplicate-content blocking, zod validation
with strict schemas, same-origin checks on API writes, JWT sessions in httpOnly cookies, security headers.

## Tests

```bash
npm run lint && npm run typecheck
DATABASE_URL=postgresql://app:app@localhost:5432/aihunter_test npm test   # unit + DB integration
npm run build && npm run test:e2e                                         # Playwright, uses aihunter_e2e
```

The e2e suite signs in through a fake X provider (`src/lib/test-auth.ts`), which only exists when
`NODE_ENV=test` or `E2E_TEST_AUTH=1` **and** the database is on localhost **and** the app is not on
Vercel / `APP_ENV=production`. `tests/unit/test-auth-guard.test.ts` covers the guard.

## Deploy (Vercel + hosted Postgres)

1. Create a Postgres database (Neon, Supabase, Railway, RDS…) and copy its URL.
2. Import the repo in Vercel, set the environment variables above, and set the build command to
   `npx prisma migrate deploy && npm run build`.
3. In the X developer portal, add `https://<your-domain>/api/auth/callback/twitter` as the callback URL.
4. Run `npx prisma db seed` once against the production database.
5. `vercel.json` schedules the daily re-verification.
