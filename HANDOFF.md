# Rink: handoff notes

Read this first if you are picking up the project. It says what Rink is, how it is set up, what is finished, what is left, and the rules the owner works by. No secrets are in this file or the repo; keys live in Vercel and `.env.local`.

_Last updated: 2026-11-17. Latest code on `main`._

## What Rink is

A link-in-bio product for creators and small businesses in Africa, at **rinkbio.com**. Three things in one:

1. **A page that looks like you:** `rinkbio.com/username`, with List, Bento or Featured layouts, themes, fonts, cards, social icons, YouTube and Spotify players, countdowns.
2. **Short links that count:** `rinkbio.com/l/slug` logs country, device, source and time (no IP addresses stored). Password, end date, pause on paid plans.
3. **Insights and Smart page:** plain-words analytics, "bio links" (a different link per place you share), and Smart rules (show a greeting or pin or hide a card by source, country, returning visitor, date).

The owner is a non-developer creator. Talk to them in plain words and show designs before building big changes.

## Stack and services

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4. Scripts: `npm run dev` (port 3100), `npm run typecheck`, `npm run build`. No automated tests yet.
- **Supabase** (Postgres, Auth, Storage, RLS). Region eu-west-1. Local dev has no Supabase keys, so most dashboard pages only work on the live site.
- **Vercel** hosts it, personal account only. `vercel.json` pins functions to `dub1` (near the database). Pushing to `main` on GitHub (`Raygan-design/rink`) deploys automatically.
- **Resend** sends all email through Supabase SMTP, sender `dev@rinkbio.com`. Email templates in Supabase use the brand colours; they should be refreshed when the final logo exists.
- Env vars (see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
- Country on clicks and for prices comes from Vercel's `x-vercel-ip-country` header, so it is empty locally.
- Design: Figma file `JFx6xfToTFkVaLvJ6dDMJt` (LINK-IN-BIO). Pages: "MVP Screens" (original), "Archive · not in code" (superseded designs), "V2 · UX redesign" (the current design: editor B1–B8, phone C1–C3, Home/Links/Insights/Settings D1–D6, onboarding and sharing E0–E5, landing L1 desktop and L2 phone).

## Database

Migrations in `supabase/migrations/` are run by hand in the Supabase SQL editor, in order. **All four are applied in production:**

| File | Adds |
|---|---|
| `0001_init.sql` | pages, blocks, links, clicks, views, RLS, `avatars` bucket |
| `0002_socials.sql` | social icons on a page |
| `0003_smart_rules.sql` | `pages.smart_rules` |
| `0004_plans_and_protection.sql` | accounts and plans, plan limit functions and triggers, short-link rate limits and lock flags, reports, blocked domains |
| `0005_free_short_links.sql` | **NOT RUN YET** — lets the landing page make short links with no account (nullable `links.owner`, `maker_hash`, 10/day cap) |

A new migration must be a new numbered file and the owner must be told to run it (or run it with them) before the code that needs it ships.

## Plans and limits

Defined in `src/lib/plan-limits.ts` (and enforced again in the database by migration 0004) and shown in `src/lib/plans.ts`:

| | Free | Starter | Pro | Studio |
|---|---|---|---|---|
| Tracked clicks / month | 1,000 | 10,000 | 100,000 | Unlimited |
| Bio links | 3 | 10 | Unlimited | Unlimited |
| Smart rules | 1 | 3 | Unlimited | Unlimited |
| Insights history (what the code allows) | 7 days | 30 days | 90 days | 90 days |
| Password / end date on short links | no | yes | yes | yes |

Paid plans are **not on sale yet**: every paid plan button says "Coming soon" and everyone is on Free. No payment provider is wired up (Paystack is the plan). Features marked "Soon" in the plan list are not built.

Prices (`src/lib/currency.ts`): GH₵ for Ghana, ₦ for Nigeria, US$ for everyone else, whole numbers, picked from the visitor's country. **There is no currency switch on the page** (owner's decision). `?cur=` only works in local dev, for testing.

## Where things live

```
src/app/page.tsx                    landing page (v2)
src/app/(auth)/                     login, signup (takes ?claim=name), forgot/reset password
src/app/onboarding, src/app/welcome 3-step setup, then the "You are live" screen
src/app/dashboard/                  Home, editor (Page), links, bio-links, analytics, settings
src/app/dashboard/smart             redirects to /dashboard/editor?mode=smart
src/app/dashboard/editor-actions.ts server actions for the editor (add, update, duplicate, delete, reorder, site preview)
src/app/[username], /[username]/[tag]   public page, and bio-link tagged visits
src/app/l/[slug]/route.ts           short link redirect + click logging
src/app/report, src/app/link/       report a link, link state pages (paused, expired, locked, blocked, reported)
src/components/editor/PageEditor.tsx   the editor: canvas = the real page, inspector with Content / Design / Smart tabs
src/components/public/PublicPage.tsx   renders a page (public, preview, and edit mode)
src/components/smart/SmartEditor.tsx   Smart panel, rule modal, "Viewing as" preview
src/components/landing/             claim box on the landing page, name hand-off to sign-up
src/lib/                            plan-limits, plans, currency, safe-url, site-preview, track, analytics, smart, demo
```

Useful local-only routes: `/demo/editor` (editor with sample cards, add `?mode=smart` or `?mode=design`), `/demo/onboarding`, `/demo/list|bento|featured`.

## Current state (v2)

The v2 redesign was approved and **is built and live**:

- Navigation: Home, Page, Links, Insights; Settings under the user's name.
- Page editor: the phone preview is the editor. Tap a card to edit; inspector tabs Content / Style / Visibility; undo for delete (6 seconds); duplicate; new cards go to the top; one "Add" for everything (social profiles ask "icon or card"); website picture found automatically for link cards and removable. Keyboard: Esc and Delete.
- **Smart is a third mode of the editor** (Content, Design, Smart), with a "Viewing as" picker above the phone.
- Real brand logos everywhere (simple-icons, `src/components/BrandIcon.tsx`).
- Links: short links grouped by what they point at; "Where you share" holds bio links.
- Insights in plain words; own addresses (rinkbio.com, vercel.app, localhost) are ignored as a visitor source.
- Onboarding: claim link (with free suggestions), profiles, look. Landing page claim box passes the name to sign-up, onboarding fills it in.
- Landing v2: claim-your-link hero, logos, three steps, features grid, "Made for how Africa shares", pricing, grouped compare table, questions, final call.
- Abuse protection on short links: rate limits (60 per hour, 300 per day), blocked domains, reports, SSRF-safe website-picture fetching.

## Still to do (rough priority)

0. **Run `supabase/migrations/0005_free_short_links.sql`** in the Supabase SQL editor. Until it runs, the "Just need a quick short link?" box on the landing page answers "Free short links aren't switched on yet".
0b. **Mismatch to fix:** the landing page and plan list promise Pro "12 months" and Studio "All time" insights, but `historyDays` in `src/lib/plan-limits.ts` caps both at 90 days (and the range tabs cap at it). Either raise the code limits or change the wording, so we do not promise what the product does not do.
1. Check the claimed-name flow end to end with a real new account (landing claim box, sign-up, email confirm, onboarding prefill). Only the first two steps were tested locally.
2. Live test of add, undo, delete and duplicate on rinkbio.com, and clean up any test cards.
3. Settings (design D6) and Bio links (D3) are only loosely aligned with the Figma designs.
4. A final check of every dashboard screen at phone width.
5. `src/components/editor/Playground.tsx` is unused (the owner asked for it to be taken off the page); delete it or leave it.
6. Owner tasks: add a `support@rinkbio.com` alias in Zoho mail, recheck exchange rates behind the prices, choose a final logo and then update the logo and email templates, set up Paystack when paid plans start.
7. Not built: custom domains, own fonts, scheduling cards, CSV export, email sign-up block, team seats, multiple pages, QR with logo, automated tests.

## How the owner wants to work (please keep to this)

- **Design in Figma first, then code.** Keep Figma and code in sync. Move superseded designs to the "Archive · not in code" page, never delete them. For big changes, show the design and wait for approval before building.
- **Plain language** in the product and in replies. No jargon in the UI.
- **Deploy to a personal Vercel only.** Never use the "Greyend" Vercel team or account.
- **The owner types all passwords, authenticator codes, API keys and tokens.** Never ask for them in chat and never put them in files or commits.
- Do not buy anything or start paid services. Confirm before anything irreversible (deleting data, sending messages, publishing).
- Do not mention competitors (Linktree) in the product or pricing text.
- Everything should work for real for the first users: short links, tracking, limits, safety.
- Run `npm run typecheck` and `npm run build` before pushing. If a dev server is running, stop it before `next build` (they clash), then `rm -rf .next`.

## Gotchas

- Files with `"use server"` can only export async functions; keep constants in a separate file (a `/report` 500 came from this).
- Local dev has no Supabase, so the dashboard cannot be used locally; test with the `/demo/*` routes or on the live site.
- Server action errors from the database should go through `friendlyDbError` in `src/lib/plan-limits.ts`.
- After a deploy, give Vercel a minute; check `https://rinkbio.com` rather than assuming.
