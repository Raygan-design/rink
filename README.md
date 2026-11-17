# loop

A link in bio that feels like you. Free for creators.

- **A page that looks like you:** Bento tiles, a simple List, or a Featured highlight. Colours, fonts, corners and "vibes" you can change in a tap.
- **Short links that track:** every link gets a short link (`/l/pod`). Clicks are logged with country, city, device, browser, source and time.
- **Bio links:** use a different link in each place you share your page (`/ayorivers/ig`, `/ayorivers/tt`). The dashboard shows which one brings visitors and which one gets clicks. This is separate from short links.
- **Link protection:** pause a link, set an expiry date, or ask for a password.

> **"loop" is a working name.** Change it in `src/lib/brand.ts` and `package.json` when the real name is picked.

Designs live in Figma: [LINK-IN-BIO](https://www.figma.com/design/JFx6xfToTFkVaLvJ6dDMJt/LINK-IN-BIO).

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage) · deploys to Vercel.

## Run it locally

```bash
npm install
cp .env.example .env.local   # then fill it in (below)
npm run dev                  # http://localhost:3100
```

Without any keys you can still look around: `/` (landing), `/demo/list`, `/demo/bento`, `/demo/featured` (sample pages), `/demo/onboarding` (the setup flow), `/login`, `/signup`.

### 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql). It creates the tables, row level security and the `avatars` storage bucket.
3. Copy **Project URL**, **anon key** and **service_role key** (Settings → API) into `.env.local`.

### 2. Auth settings

In Supabase → Authentication → URL Configuration:

- **Site URL:** `http://localhost:3100` (your Vercel URL in production)
- **Redirect URLs:** `http://localhost:3100/auth/callback` (and the production one)

For "Continue with Google", enable the Google provider under Authentication → Providers.
For quick local testing you can turn off "Confirm email".

### 3. Deploy on Vercel

Import the repo, add the same four env vars (`NEXT_PUBLIC_SITE_URL` = your production URL), deploy. Country and city on clicks come from Vercel's request headers, so they fill in automatically there. Locally they are empty.

## How it works

| URL | What it does |
|---|---|
| `/[username]` | Public page. Logs a page view. |
| `/[username]/[tag]` | Same page, but the visit and every click from it are tagged (a bio link). |
| `/l/[slug]` | Short link. Logs the click after sending a `302` redirect (so it adds no delay), then goes to the destination. Handles paused, expired and password-protected links. |
| `/dashboard` | Home, Page editor, Analytics (and per-link details), Bio links, Short links, Settings. |
| `/onboarding` | Profile → use case → vibe → layout → first links, with a live preview. |

**Privacy:** IP addresses are never stored. A visitor is counted with a daily-rotating hash of IP + browser, so unique visitors work without tracking people across days.

**Security:** analytics tables can only be written by the server (service-role key, never sent to the browser). Owners can only read their own rows (RLS). Redirect destinations must be `http(s)`.

## Project layout

```
src/app/            routes (public page, short links, auth, onboarding, dashboard)
src/components/     UI, public page renderer, onboarding flow
src/lib/            supabase clients, tracking, analytics, presets, types
supabase/migrations database schema
```

## Not built yet

- Smart page rules (show different content by source, country or time)
- Custom domains and uploading your own fonts
- Drag-to-reorder and on-canvas editing (reordering uses up/down buttons for now)
- Link scheduling UI (the database supports `starts_at` / `ends_at`)
- Payments (Paystack, Flutterwave, mobile money) and paid plans
- QR codes, email notifications, mobile app shell
- Automated tests
