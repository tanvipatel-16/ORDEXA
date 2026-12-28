# Moving ORDEXA's database to Neon (free) — do this before ~20 Jan 2027

## Why

ORDEXA currently uses Render's **free** Postgres (`ordexa-db`), created
**27 Dec 2026**. Render free databases **expire 30 days after creation**
(so around **26 Jan 2027**): the database becomes inaccessible, and after
a 14-day grace period Render **deletes it with all its data**. Free
databases have no backups. (Render docs: https://render.com/docs/free)

Neon's free Postgres does not expire like that, and ORDEXA already works
with any Postgres — the app only reads one environment variable,
`DATABASE_URL`. No code change is needed. This takes about 15 minutes.

> ⚠️ **What moves and what doesn't:** pointing the app at a new, empty
> Neon database creates fresh empty tables automatically. Existing users
> and their tasks/notes do **not** copy themselves. If real users already
> have data worth keeping, do the backup step below first and ask for
> help restoring it. If it's still just test accounts, a fresh start is
> fine — everyone simply signs in with Google again.

## Steps (Tanvi does these — accounts are in her name)

### 1. Back up first (2 minutes, do it even if data looks unimportant)

- In ORDEXA, open **Settings → Export** and save the JSON file. That is
  your personal copy of your tasks/goals/dates/notes.
- (Full-database backup concept: `pg_dump "<old DATABASE_URL>" > backup.sql`
  copies every user's data; `pg_restore`/`psql` loads it into the new
  database. Render's free plan has no built-in backups, so this manual
  dump is the only full copy. Ask Gabbar/Muse to run it with you if
  other people's data matters.)

### 2. Create the Neon project

1. Go to **neon.tech** → **Sign up** (use the same Google account as the
   project, so everything stays in one place).
2. **Create project** → name it `ordexa`, pick the region closest to
   India if offered (e.g. Singapore / Mumbai), Postgres version default.
3. Neon shows a **connection string**. If you miss it: project dashboard
   → **Connect** button.

### 3. Copy the right connection string

In the Connect dialog:

- Turn **Connection pooling OFF** — you want the **direct** string (the
  hostname must **not** contain `-pooler`).

  Why: ORDEXA runs `prisma migrate deploy` on every start to create/
  update tables, and migrations need a direct connection (the pooler,
  PgBouncer, can break their locking). ORDEXA is one small server with
  Prisma's own connection pool, so the direct string is perfectly fine
  for normal traffic too. Pooling only becomes important with many
  server instances — see "Later, if ORDEXA grows" below.

- The string looks like:
  `postgresql://user:password@ep-xxxx.region.aws.neon.tech/neondb?sslmode=require`
- Keep `?sslmode=require` — Neon requires encrypted connections.
- If the string also contains `&channel_binding=require`, delete that
  part (Prisma's connector doesn't use it; `sslmode=require` still
  encrypts the connection).
- Optional but recommended: add `&connect_timeout=15` at the end. Neon
  free compute sleeps when idle and takes a few seconds to wake; this
  gives the first request time instead of erroring.

### 4. Paste it into Render

1. Render dashboard → the **ordexa** web service → **Environment**.
2. Edit **`DATABASE_URL`** → paste the Neon string → **Save Changes**.
   (Change nothing else. In particular, don't touch `JWT_SECRET` —
   changing it logs everyone out.)
3. Render redeploys automatically after an env change. If it doesn't,
   use **Manual Deploy → Deploy latest commit**.

> Note: `render.yaml` now marks `DATABASE_URL` as `sync: false`, so
> re-syncing the Blueprint later will not overwrite your Neon string.

### 5. Verify (don't skip)

1. Render → ordexa → **Logs**: you should see the Prisma migration apply
   (`migrate deploy` creating tables on the empty database) and
   `ORDEXA server listening on …` with no connection errors.
2. Open **https://ordexa.creativeinfo.store** → sign in with Google.
   First login on the fresh database creates your account + welcome data.
3. Add a task, refresh the page — it should still be there.
4. Optional check: Neon dashboard → **Tables** should list `User`,
   `Task`, `Goal`, `ImportantDate`, `Note`.

### 6. Clean up

- Once verified, the old Render database can be left to expire on its
  own, or deleted in Render to keep things tidy. **Only after** step 5
  passes and your export from step 1 is saved.

## If something goes wrong

- **Deploy fails / logs show connection or SSL errors:** re-check the
  pasted string — no spaces or line breaks, `?sslmode=require` present,
  no `-pooler` in the hostname, no `channel_binding` part.
- **Site loads but login fails:** check Render logs for the real error;
  the app deliberately shows users only a generic message.
- **Rollback:** paste the old Render connection string back into
  `DATABASE_URL` (Render → ordexa-db → Connect → External Database URL)
  and redeploy. This only works until the free database expires.

## Later, if ORDEXA grows (not needed now)

With many users/instances, use Neon's **pooled** string (`-pooler`
hostname, plus `&pgbouncer=true&connection_limit=1`) for the app and keep
the direct string for migrations via Prisma's `directUrl` in
`server/prisma/schema.prisma` with a `DIRECT_URL` env var. That is a
small code change — do it only when connection limits actually bite.
