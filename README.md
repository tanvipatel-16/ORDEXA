# ORDEXA

**Everything in its place, and a little calmer.**

A calm daily-organisation web app: plan Today, the Week, the Month and the Year, tick tasks off with a satisfying tick, keep notes, mark important dates on a calendar, and let a little character companion react to your progress.

ORDEXA is a personal organisation tool. It does not diagnose or treat any medical condition. Your notes and lists are private to your account.

## Features

- **Dashboard** — greeting, today's progress, cards for Today / Weekly / Monthly / Yearly / Notes
- **Today** — pending + completed, priority dots, category · time, progress card with character + Next up, animated satisfying tick (undo by unticking)
- **Weekly** — Monday–Sunday columns, today highlighted
- **Monthly** — the whole month week-by-week with per-week progress
- **Yearly** — goal progress bars (+1 step), important dates by quarter
- **Notes** — search, pin, editor with Bold / Italic / Underline / List / Checklist, auto-save
- **Calendar** — month grid with priority dots, selected-day panel
- **Characters** — Pebble, Sunny, Sprout, Cloud, Drop, Bloom; expressions (Welcoming, Focused, Thinking, Celebrating, Calm, Encouraging) follow daily progress
- **Settings** — profile, privacy toggles, reminders, appearance Light / Warm / Dark, timezone, language, export data (JSON), delete account, set/change password
- **Phone + desktop** — sidebar on desktop, bottom navigation on phone

## Login system (same as CookedGPT)

- **Sign up only with Continue with Google** — manual signup is closed on the backend too (403), so fake-email accounts are impossible.
- **Login** with Google, or email + password if you set a password in Settings.
- **Forgot password** sends a single-use reset link (hashed token, 1-hour expiry) via the Brevo HTTP API.

## Tech stack

React + Vite (client) · Node + Express (server) · Prisma + PostgreSQL · JWT + bcrypt · Google OAuth 2.0 · deployed as one Render web service (Express serves the built client).

```
ordexa-app/
├── client/            React frontend
│   └── src/
│       ├── App.jsx            landing, auth card, shell, dashboard
│       ├── pages/             Today/Weekly/Monthly, Yearly/Notes, Calendar/Characters/Settings
│       ├── components/ui.jsx  logo, character SVG faces, tick, modal, toggle
│       ├── api/client.js      API calls with JWT
│       └── lib/dates.js       date + expression helpers
├── server/            Express backend
│   ├── prisma/        schema, migrations, seed
│   └── src/
│       ├── controllers/  auth (Google/login/forgot) + data (CRUD, settings)
│       ├── middleware/   JWT auth guard
│       └── routes/       API map
├── render.yaml        Render blueprint (web + Postgres)
└── docs/
```

Privacy rule: every database query filters by the logged-in user's id — nobody can see or edit another person's data.

## Run locally

```bash
# 1. Database: create a free Postgres (Neon/Supabase/Render) and copy its URL
cp server/.env.example server/.env   # fill DATABASE_URL + JWT_SECRET
npm run build                        # installs + builds client, generates Prisma client
cd server && npx prisma migrate deploy && npm run seed && cd ..
npm start                            # http://localhost:5000
```

Local demo login (seed only, never on production): `demo@ordexa.local` / `demo12345`

For frontend-only development with hot reload: `npm run dev:server` and `npm run dev:client` (Vite proxies `/api` to port 5000).

## Deploy on Render (Tanvi's steps)

1. Push this folder to a GitHub repo named **ORDEXA**.
2. Render → **New → Blueprint** → select the ORDEXA repo. Render reads `render.yaml` and creates the web service + Postgres database.
3. When asked for env values:
   - `APP_BASE_URL` = your Render URL, e.g. `https://ordexa.onrender.com` (no trailing slash)
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` = from Google setup below
   - `BREVO_API_KEY` + `MAIL_FROM` = optional, only for forgot-password emails (same Brevo account as CookedGPT; `MAIL_FROM` = `ORDEXA <your verified sender email>`)
   - `DATABASE_URL` and `JWT_SECRET` are filled automatically by the blueprint.
4. Deploy. Open the URL — landing page should show. Sign up with Google to test.

## Google login setup (one time, ~5 minutes)

Same as CookedGPT, but a **new** OAuth client for ORDEXA:

1. [console.cloud.google.com](https://console.cloud.google.com) → create project **ORDEXA** (or reuse the CookedGPT project and add a second client).
2. **Google Auth Platform → Branding**: App name `ORDEXA`, your Gmail as support + developer email, home page = your Render URL, privacy/terms = Render URL + `/privacy`… (landing footer carries the disclaimer), authorized domain = `onrender.com`. **Do not upload a logo** (it blocks Publish, like CookedGPT).
3. **Audience**: External → **Publish app** (so anyone can sign in).
4. **Clients → Create OAuth client → Web application**, name `ORDEXA Web`:
   - Authorized JavaScript origins: `https://ordexa.onrender.com` (your real URL, no path)
   - Authorized redirect URIs: `https://ordexa.onrender.com/api/auth/google/callback`
5. Copy Client ID + Secret into Render Environment as `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`. Never paste the secret in chat or GitHub.
6. Render → Manual Deploy → Deploy latest commit. Test Continue with Google.

## Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Render blueprint (auto) | Postgres connection |
| `JWT_SECRET` | Render blueprint (generated) | Signs login tokens |
| `APP_BASE_URL` | You set | Public URL, used for Google redirect + reset links |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | You set | Google sign-in |
| `BREVO_API_KEY` / `MAIL_FROM` | Optional | Forgot-password emails |
| `PORT` | Render (auto) | Server port |
