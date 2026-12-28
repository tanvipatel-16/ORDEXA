# ORDEXA Security

ORDEXA is a personal planner (React + Express + Prisma/PostgreSQL).
Sign-up is Google-only; users may optionally set a password in Settings
for email login. There is no email sending and no forgot-password flow.
This file explains the protections in place — written so it can be
explained in a viva/demo.

## Reporting a problem

Found a security issue? Please tell the project owner (Tanvi) directly
rather than posting it publicly, with steps to reproduce. There is no
bug-bounty programme; this is a student project. Please don't access
other users' data while testing — use your own account.

## Authentication & sessions

- **Google OAuth 2.0** (authorization-code flow) is the only sign-up.
  The `state` parameter is a signed, 10-minute, single-purpose token
  (CSRF protection); it is not a login token and the auth guard rejects
  it as one. Only Google-verified emails are accepted.
- **Passwords** (optional, set in Settings) are hashed with **bcrypt**
  (cost 10), never stored or logged in plain text. Changing a password
  requires the current one.
- **Login errors are generic** ("Invalid email or password") and the
  server runs a dummy bcrypt comparison for unknown emails, so neither
  the message nor response timing reveals whether an account exists.
- **Sessions are JWTs** (HS256, issuer-checked, algorithm pinned),
  expiring after **7 days**. The signing secret comes only from the
  `JWT_SECRET` environment variable; in production the server refuses to
  start without a secret of at least 32 characters. No cookies are used.
- After Google login the token briefly arrives in the redirect URL and
  the client immediately scrubs it from the address bar/history.
- **Known trade-off:** the token is stored in `localStorage`, so any
  XSS bug could steal it (mitigated by the CSP below, React's escaping,
  and note-HTML sanitising). The alternative — `httpOnly` cookies —
  would need CSRF tokens and a bigger redesign; 7-day expiry limits the
  damage window. This is the standard trade-off for a small SPA.

## Authorisation & privacy

- Every protected route requires a valid token, and **every database
  query filters by the logged-in user's id** — one user cannot read,
  edit, or delete another's tasks/goals/dates/notes, even by guessing
  ids (updates/deletes match on `id + userId` together).
- Profile updates use a field whitelist; password hashes and reset
  fields are stripped from every API response.
- Users can **export** all their data as JSON and **delete** their
  account (cascades to all their rows) from Settings.

## Rate limiting (abuse / brute force)

Friendly JSON `429` responses with `RateLimit-*` headers:

| Scope | Limit |
|---|---|
| All `/api` traffic, per IP | 300 / 15 min |
| Login failures, per IP | 30 / 15 min |
| Login failures, per IP + email | 10 / 15 min |
| Google sign-in endpoints, per IP | 30 / 15 min |
| Password change / export / delete, per IP + user | 20 / 15 min |

Only *failed* logins count, so real users aren't locked out by success.
IPv6 addresses are grouped by /64 so rotating addresses doesn't dodge
limits. Counters are in-memory (reset on restart, single instance) —
fine for the current single free-tier server; a shared store (e.g.
Redis) would be the next step if it ever scales out.

## Security headers

Set by Helmet on every response (the server also serves the React app):

- **Content-Security-Policy** — scripts only from our own origin (no
  inline scripts/event handlers), images from self + Google avatars,
  `frame-ancestors 'none'`, `object-src 'none'`, form actions limited
  to self + Google. Google login is a redirect, so CSP doesn't break it.
- **X-Frame-Options: DENY** (clickjacking), **X-Content-Type-Options:
  nosniff**, **Referrer-Policy: strict-origin-when-cross-origin**,
  **Permissions-Policy** disabling camera/mic/geolocation/payment/USB.
- **HSTS** (180 days) in production only, so local http dev still works.
- **CORS** restricted to the site's own origin (+ localhost dev); the
  app is same-origin in production and uses Bearer tokens, not cookies.
- API responses send `Cache-Control: no-store` (personal data/tokens are
  never cached); `index.html` is `no-cache`, hashed assets immutable.

## Input validation

- Request bodies capped at **256 KB** (friendly `413` beyond that);
  malformed JSON gets a generic `400`.
- Every field is length-checked and rejected with a friendly message
  (task/goal/date/note titles ≤ 120 chars, note body ≤ 20,000, name
  ≤ 60, email ≤ 254, password 8–128, etc.). Dates/times must be real
  calendar values in a sane range; categories/priorities/settings are
  whitelists; numbers are range-checked integers.
- Note HTML is sanitised server-side on save (scripts, iframes, event
  handlers, `javascript:` URLs stripped) — defence in depth with CSP.
- All database access goes through Prisma's parameterised queries
  (no string-built SQL → no SQL injection).

## Error handling & logging

- API errors are generic JSON (`Something went wrong…`, `Not found.`) —
  never stack traces, SQL, or internal details. Async handler failures
  are caught centrally so a database hiccup can't crash/hang a request.
- Server logs record error name + message only — never passwords,
  tokens, request bodies, or user content. Prisma query logging is off.

## Secrets & dependencies

- Secrets (`DATABASE_URL`, `JWT_SECRET`, Google client secret) live only
  in environment variables (Render Environment / local `.env`, which is
  git-ignored along with `.env.*` and key files). `.env.example`
  contains placeholders only. The repo was scanned — no committed
  secrets.
- Dependencies are kept at the latest patch/minor within their major
  versions. Major upgrades (Express 5, Prisma 7, React 19, Vite 8) are
  deliberately not rushed; they need testing. Run `npm audit` in
  `client/` and `server/` regularly (e.g. monthly) and apply safe fixes
  with `npm audit fix` (never `--force` blindly); rebuild the client
  after any client dependency change.

## Database

- One `DATABASE_URL` env var; any PostgreSQL works. External databases
  must use TLS (`?sslmode=require`, included in Neon's string).
- ⚠️ Render's free Postgres expires ~30 days after creation (created
  27 Dec 2026). Move to free Neon before ~20 Jan 2027 —
  see [docs/DATABASE_MIGRATION.md](docs/DATABASE_MIGRATION.md).
- Backups: free tiers here have none built in. Users can export their
  own data from Settings; a full backup is a manual `pg_dump`.

## Honest limits

- No 2FA beyond Google's own, no email verification flow (Google
  verifies), no account-recovery email (by design — Google login always
  works).
- In-memory rate limits reset on restart; a distributed attack across
  many IPs is only slowed, not stopped (that needs a CDN/WAF — paid or
  Cloudflare free tier could be added later).
- `localStorage` token trade-off as described above.
- Free-tier hosting sleeps when idle and has no SLA or managed backups.
