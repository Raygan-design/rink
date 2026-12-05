# Rink: handoff notes

Read this first if you are picking up the project. It says what Rink is, how it is set up, what is finished, what is left, and the rules the owner works by. No secrets are in this file or the repo; keys live in Vercel and in a local `.env.local` (see `.env.example`).

_Last updated: 2026-11-22._

## What Rink is

A link-in-bio product for creators and small businesses in Africa, at **rinkbio.com**. Four things in one:

1. **A page that looks like you:** `rinkbio.com/username`, with one layout (List; Bento and Featured were removed on 2026-11-30, and older pages saved as those show as the list), themes, fonts, cards, social icons, YouTube and Spotify players, countdowns.
2. **Short links that count:** `rinkbio.com/l/slug` logs country, device, source and time (no IP addresses stored). Password, end date and pause on paid plans. The landing page also makes **free short links with no account**.
3. **Insights and Smart page:** plain-words analytics, "bio links" (a different link per place you share), and Smart rules (greet, pin or hide a card by source, country, returning visitor or date).
4. **Invoices:** make an invoice in four steps, send the link (`rinkbio.com/i/slug`) on WhatsApp or email, tick it off when the money lands, and see what you have earned and who still owes you. Rink records payments; it never moves money.

The owner is a non-developer creator. Talk to them in plain words and show designs before building.

## The V3 look (Figma page "V3 · Fresh look", in code since 2026-11-22)

V3 is now the live design (V2 stays in Figma as history). Same screens and flows, new look:

- **Colours** (`globals.css` `@theme`): white page (`surface`), soft grey for tiles and fields (`app` #F9FAFB), chips and tab tracks (`subtle` #F2F4F7), thin borders (`line` #E9EAEB), ink #181D27, muted #535862. Orange `#FF5A36` is unchanged and is the button colour. Small green text uses `text-ok-ink` (#067647); fills use `ok` (#17B26A). No shadows on cards (only on windows and menus that float).
- **Creators' own colours are untouched**: public pages, presets (`lib/presets.ts`), swatch lists in the editor and the client's invoice paper keep their old values, so saved pages look the same.
- **Number cards** (`components/StatCard.tsx`, used on Home and Invoices): name, the number on its own line, then the change (arrow, %, "vs last week"). Same height on every card. Big numbers are shortened by `compactNumber` / `moneyCompact` (100,000 → 100K, 1,200,000 → 1.2M; under 100,000 every digit). No bars or icons.
- **Landing**: sections alternate white and grey (`bg-app` bands on Everything, Invoicing, Questions).
- **New in code**: Change your name / Change your link open the same small window as Change email; deleting a short link asks first (with "Pause it instead"); `app/error.tsx` is the "Something went wrong" page; text is never under 12px in the dashboard; bigger phone tap targets.
- **In Figma V3 but not in code yet**: Home on the first day, the account menu, the Help and feedback card in Settings (needs a real support address first), the Insights "make a rule" tip, phone Design with the page still visible.
- **Change email**: with Supabase "Secure email change" on, both links must be opened. `/auth/confirm` now says "One more step" after the first one instead of "Email changed". Consider turning "Secure email change" off (see `supabase/email-templates/README.md`).

## The phone app (Figma "M · Mobile app (V3)", in code since 2026-11-22)
- **Nav:** bottom tab bar (Home, Page, Insights, Invoices, Shortener); no sidebar on phones. The picture top right opens an account menu (Settings, notifications, help, log out). Settings is a list on phones; computers keep tabs.
- **Page tab** (`/dashboard/page`, `PageLanding.tsx`): your live page, Edit page, Share, QR, paste-to-add. Edit page opens `/dashboard/editor` full screen (no tab bar); the ‹ goes back. `?add=<link>` on the editor adds that card on open.
- **Page editor on a phone** (`PageEditor.tsx`, `MobileDock.tsx`): one screen, no Content/Design/Smart tabs. The same phone frame as on computer, shrunk to fit above a bottom bar: paste a link (+ More for everything else) and the design tools (Theme, Header, Background, Font, Buttons, Colours, Smart). Tapping a card, a tool or the profile opens a panel from the bottom (`BottomSheet.tsx`, inline mode); hold and drag it anywhere: bigger, a title row, or closed; the page above resizes live. The eye button opens the real page in a new tab.
- **BottomSheet** (`src/components/BottomSheet.tsx`) is the shared panel: overlay (add, choose, confirm) or `inline` (the page or invoice stays visible above it).
- Also phone-only: Home (live page card + paste bar), Links (Shorten a link + row menu as sheets), Insights (period sheet, metric chips), Invoices (floating New invoice, editor with live invoice preview), sign-up "Pick a look" with a live page.
- Short links: the ending box checks live whether it is free (`checkEnding`, server action using the service role, answers yes/no only); each link can be edited (name, destination, ending) from its menu (`updateLink`). Changing an ending breaks old copies of the link, and the box says so.
- Not done: Figma frames for the Security tab, two-step windows and the delete-account password field still to add.

## Security (added 2026-11-22)

- **Invoice links are private.** A link is `rinkbio.com/i/<12 random characters>` (for example `/i/k3m9x2qp4wzc`), letters and numbers only (a URL can only safely carry those; strength comes from length). 12 stays safe well past a million users; adding a limit on repeated wrong guesses (a Vercel rule on /i/) is the next layer (`src/lib/invoice-link.ts`, made with node:crypto). Before this, links ended in the invoice number and could be guessed. Old invoices keep their old (guessable) link until the owner taps **Make them private** on the Invoices screen (`PrivateLinksNotice`, action `makeInvoiceLinksPrivate`); clients holding an old link then need the new one. No migration is needed.
- **Invoice numbers are per client** (`numberForClient` in `src/lib/invoices.ts`): each client has their own front letters (KWA for Kwame Studios, ZEN for Zenith Media) and counts from 001, carrying on from the last invoice made for THAT client. A clash (Kwame and Kwasi) tries their initials, then more letters, then a digit. Picking a client in the editor renumbers a draft (`suggestInvoiceNumber`); a number typed by hand is left alone. Invoices with no client yet are INV-0001, INV-0002, ... until one is picked. Nothing to run in Supabase.
- **Password change and account deletion ask for the current password** (`wrongPassword` in `settings/actions.ts`; Google-only accounts have none to ask for).
- **Two-step login** (authenticator app: Google Authenticator, Microsoft Authenticator, Authy, 1Password). Settings → Account → Two-step login. Needs **TOTP switched on** in Supabase (Authentication → Sign In / Providers → Multi-Factor). Once an account has it, `src/middleware.ts` sends every login to `/login/verify` until the code is entered (the check is in the app, not in the database rules). **There are no backup codes**: if someone loses their phone, remove their factor by hand (Supabase → Authentication → Users → the user → remove the factor), after checking it is really them.
- **"Was this you?" emails** (`src/lib/security-alert.ts`) go to the account's email when the email or password changes, two-step login is turned on or off, or the account is deleted. They need `RESEND_API_KEY` in Vercel; without it nothing is sent and nothing breaks. `SUPPORT_EMAIL` (default dev@rinkbio.com) is the address named in them: change it once a support address exists.
- **Security headers** (`next.config.ts`): nosniff, referrer policy, permissions policy, HSTS and "no framing" in production, and a full Content-Security-Policy in **Report-Only** mode (it warns in the browser console, blocks nothing). After a few weeks without warnings it can be made a real policy.
- **Not done on purpose, for later:** CAPTCHA / rate limits on log in and sign up, backups and a grace period before deleting an account, error alerts, the Supabase Security Advisor review.

## Stack and services

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4. Scripts: `npm run dev` (port 3100), `npm run typecheck`, `npm run build`. Tests: `npm test` (vitest, logic only).
- **Supabase** (Postgres, Auth, Storage, RLS), region eu-west-1. There is no `.env.local` in a fresh clone, so **the dashboard cannot run locally** — use the `/demo/*` routes or the live site.
- **Vercel** hosts it, personal account only. `vercel.json` pins functions to `dub1` (near the database). Pushing to `main` on GitHub (`Raygan-design/rink`) deploys automatically.
- **Resend** sends all email through Supabase SMTP, sender `dev@rinkbio.com`.
- Env vars (`.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
- Country (for clicks and for prices) comes from Vercel's `x-vercel-ip-country`, so it is empty locally.
- Design: Figma file `JFx6xfToTFkVaLvJ6dDMJt` (LINK-IN-BIO), page **"V2 · UX redesign"** — this is the live design flow: `B1–B8` editor, `C1–C3` editor on a phone, `D1–D6` dashboard plus four `Phone · …` screens, `E0–E5` sign-up and onboarding, `L1`/`L2` landing, and the section **"F · Invoicing"** below the landing (`F1–F13` plus three `Phone · …` screens; `F0` holds the shared Sidebar and Status pill components). "Archive · not in code" (its own page) holds superseded designs.

## Things only the owner can do (features already coded, waiting on these)

1. **Run `supabase/migrations/0005_free_short_links.sql`** in the Supabase SQL editor. Until then the free link shortener page (`/shorten`, the "Link shortener" tab in the landing menu) answers *"Free short links aren't switched on yet."*
2. **Turn on Google sign-in.** The code is complete; the provider is **not enabled** (`/auth/v1/authorize?provider=google` returns "provider is not enabled"). Steps:
   - Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID** → *Web application*.
   - Authorised redirect URI: `https://<supabase-project-ref>.supabase.co/auth/v1/callback`.
   - Supabase → Authentication → Providers → **Google**: enable, paste the Client ID and Client Secret.
   - Supabase → Authentication → URL Configuration: Site URL `https://rinkbio.com`, Redirect URLs include `https://rinkbio.com/auth/callback`.
   - For the **Connect Google** row in Settings, also switch on **manual linking** in Supabase Auth settings.
3. Migration 0006 (invoicing) has been run, and invoicing is live on `main`.
3b. **Run `supabase/migrations/0010_feedback.sql`** (the Send feedback button saves to a `feedback` table; read it in Supabase → Table editor). Until it is run the button says "Feedback isn't switched on yet." Each message is also emailed to **support@rinkbio.com** (env `FEEDBACK_TO_EMAIL` to change it) through Resend, so `RESEND_API_KEY` must be set in Vercel and the support@ alias must exist in Zoho; replying answers the person directly.
3c. **PAUSED (2026-11-23, owner does not want to pay for texts): the phone number field in Settings and "Use my phone number" on Forgot password are hidden in the UI; the code (`PhoneField`, `ForgotByPhone`, `addPhone`, `verifyPhone`, `requestPhoneReset`) is still there. To bring it back: re-add `<PhoneField/>` in SettingsScreen Account and the toggle in `ForgotForm`.** Phone number and "Use my phone number" on Forgot password** need texting switched on: Supabase → Authentication → Sign In / Providers → **Phone** → enable and connect an SMS provider (Twilio, MessageBird, Vonage or Textlocal), OTP length 6. Until then the screens say "Texting codes isn't switched on yet." SMS costs money per text; check the provider's rates for Ghana/Nigeria/Kenya before turning it on.
3d. **Two-step login: "Don't ask again on this device for 30 days"** (`src/lib/trusted-device.ts`) is a signed cookie tied to the account and the authenticator, signed with `SUPABASE_SERVICE_ROLE_KEY`; log out clears it. A reset-password link always asks for the code first.
3e. **Rate limits (DONE 2026-11-23, in Vercel Firewall, published).** The free Hobby plan allows only ONE rate-limit rule (a second one shows the Pro upgrade list instead of saving), so everything went into one rule named **"Form limits"**: POST to `/login`, `/signup`, `/forgot-password`, `/login/verify`, `/reset-password`, `/report`, `/shorten` → **10 requests per 60 seconds per IP**, answer "Too Many Requests (429)". Not done: the `/i/` invoice-link rule (links are 12 random characters, so guessing is not realistic; needs Pro or a merge). Watch for real people behind one shared mobile-network address being blocked; if that happens, raise 10 to 20 (Vercel → Firewall → Rules → Form limits). Still to do in Supabase → Authentication → Rate Limits: emails about 30 an hour, token verifications 30 per 5 minutes. Already in the app: feedback is limited to 5 messages an hour per person; short link creation has a database limit; reports are limited to 5 a day per person.
3f. Tests and lint: `npm test` (logic tests in `src/lib/logic.test.ts`: invoice numbers, link safety, plan limits, masking, private links, trust-this-device) and `npm run lint`. Run both with `npm run typecheck` and `npm run build` before pushing.
3g. **Feedback (Send feedback button)**: each message is (1) saved in the Supabase `feedback` table, (2) emailed to `support@rinkbio.com` (change with `FEEDBACK_TO_EMAIL`) with the person's email as reply-to, (3) copied to **DashForms** (`POST https://api.dashforms.dev/projects/<DASHFORMS_PROJECT_ID>`, JSON fields `email, page, kind, message, screen`), and (4) answered with an automatic "We got your message" email from `Rink Support <support@rinkbio.com>` (`SUPPORT_FROM_EMAIL`) to the logged-in account's email only. Needs in Vercel: `RESEND_API_KEY`, `DASHFORMS_PROJECT_ID`; in Zoho: a `support@rinkbio.com` mailbox or alias. Code: `src/app/dashboard/feedback-action.ts`, `src/lib/feedback-email.ts`.
3h. **Feedback screenshots (2026-12-02): run `supabase/migrations/0021_feedback_screenshots.sql`.** People can add up to 3 screenshots (pick them, or paste one into the message box). The browser makes each one smaller (at most 1600 px, JPG) first. The server checks each is really a picture (first bytes), keeps it in the private storage folder `feedback` (Supabase → Storage; only the server can write or read it), lists the paths in `feedback.screenshots`, and attaches the pictures to the support email. Until 0021 is run, messages still save and the pictures still come with the email.
4. A `support@rinkbio.com` alias in Zoho; a final logo (then refresh the email templates); Paystack when paid plans start.

## Staging (set up 2026-12-03)

A second copy of the site for checking changes before they go live.

- **Address:** https://staging.rinkbio.com (Vercel project `rink`, personal account). It serves the git branch **`staging`**. Namecheap DNS has `CNAME staging` pointing at Vercel.
- **Database:** its own Supabase project **`rink-staging`** (ref `qqgucjnytxzuwszrgupm`), same structure as live (migrations 0001–0021 plus table grants for the app's roles, which new Supabase projects do not add on their own). It holds **no real customer data**. Live is project `rink` (ref `qwpekudkjisuptjqwzfz`).
- **Keys:** in Vercel → Settings → Environment Variables, set for **Preview + branch `staging` only**: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. The live keys are Production-only, so a staging build can never reach the live database. When adding a variable, Vercel ticks Production by default: untick it and pick only branch `staging`. Public-prefix names (`NEXT_PUBLIC_*`) must be type Config; the service-role key is Secret. `TRACKING_SALT` is left unset (the app falls back to the service-role key).
- **Email works on staging like live.** Sign-up and password emails go through Resend SMTP from `noreply@rinkbio.com` (set in Supabase rink-staging → Authentication → Emails → SMTP, same host/port/user as live). App emails (feedback, security alerts) use `RESEND_API_KEY` in Vercel, a **separate Resend key named "Staging"** (sending access only; delete it in Resend to switch staging email off without touching live). `FEEDBACK_TO_EMAIL` is unset, so feedback goes to `support@rinkbio.com` as on live. Only test with your own addresses.
- **Supabase Auth on staging is set like live:** the three email templates from `supabase/email-templates/` are pasted in (subjects too), Secure email change is off, codes are 6 digits and last 600 seconds, minimum password 6. When a template changes in the repo, paste it into BOTH projects. **Google sign-in works on staging too (set up 2026-12-03):** a separate Google Cloud OAuth client **"Rink web (staging)"** (project rink-515023; live keeps "Rink web"). Authorised origin `https://staging.rinkbio.com`; redirect `https://qqgucjnytxzuwszrgupm.supabase.co/auth/v1/callback`. Its client ID and secret are in Supabase rink-staging → Authentication → Sign In / Providers → Google (the secret was pasted by the owner; Google shows it once, so to change it add a new secret in Google and paste it there). Tested: the button signs in and lands on onboarding; the account appears only in rink-staging. If someone is blocked, the consent screen may be in Testing mode: add them under Google Auth Platform → Audience → Test users.
- **DashForms on staging:** a separate DashForms project **"Rink Support (staging)"** (ID `5ccbb49b`, same fields as live: email, page, kind, message, screen, screenshots; email notifications off). Its ID is in Vercel as `DASHFORMS_PROJECT_ID` for **Preview · branch staging only**; live keeps its own ID, so test feedback never reaches the real support project. Feedback sent from staging shows up under that project at app.dashforms.dev.
- **Staging is locked behind Vercel Authentication** (Settings → Deployment Protection → Require Log In, Standard Protection; it was briefly off on 2026-12-03 and turned back on the same day). Only people logged in to the owner's Vercel account can open staging.rinkbio.com. The Hobby plan can't add members, so anyone else (e.g. the head of development) needs the owner to turn it off for a while, or to share a preview link from Vercel.
- **Noindex:** `next.config.ts` sends `X-Robots-Tag: noindex, nofollow` on every page of Vercel **preview** builds (staging and every branch preview), and never on the production build. It reads Vercel's own `VERCEL_ENV`, not the site address (the first version compared `NEXT_PUBLIC_SITE_URL` and wrongly put noindex on live for a few minutes on 2026-12-03; fixed the same day). Checked after the fix: rinkbio.com sends no `x-robots-tag`, staging sends `noindex, nofollow`.
- **Supabase Auth (rink-staging):** Site URL and redirect URLs point at staging.rinkbio.com.

### Workflow

1. Push the change to the `staging` branch. Vercel builds it.
2. Check it at staging.rinkbio.com.
3. When happy, merge into `main` (that deploys live). Run `npm run typecheck` and `npm run build` first.
4. **Migrations:** run each new file in the rink-staging SQL editor first, test, then run it on live (project `rink`) at merge time. Keep the two databases identical.
5. If GitHub has an outage and a push does not build: Vercel → Deployments → Create Deployment → pick `staging`.

Not done yet: a small "Staging" ribbon so nobody mistakes staging for live (ribbon needs a Figma design first).

## Database

Migrations in `supabase/migrations/` are run by hand in the Supabase SQL editor, in order.

| File | Adds | State |
|---|---|---|
| `0001_init.sql` | pages, blocks, links, clicks, views, RLS, `avatars` bucket | applied |
| `0002_socials.sql` | social icons on a page | applied |
| `0003_smart_rules.sql` | `pages.smart_rules` | applied |
| `0004_plans_and_protection.sql` | accounts and plans, limit functions and triggers, link rate limits and lock flags, reports, blocked domains | applied |
| `0005_free_short_links.sql` | free short links with no account (nullable `links.owner`, `maker_hash`, 10 a day per person) | **not run yet** |
| `0006_invoicing.sql` | `invoice_clients`, `invoices`, `invoice_payments`, `pages.billing` (ways to pay + invoice look), RLS, 200 invoices a day cap | applied (2026-11-18) |
| `0009_tidy_security_advisor.sql` | locks internal functions away from the public API, pins two search paths, stops anyone listing the avatars bucket | applied on live 2026-12-03 |

A new migration must be a new numbered file, and the owner must run it before the code that needs it ships.

## Plans and limits

`src/lib/plan-limits.ts` (enforced again in the database by migrations 0004 and 0020), shown by `src/lib/plans.ts`:

**Links and clicks are never a plan limit (owner, 2026-12-02).** Every plan has unlimited links, short links, tagged bio links and clicks, and every click is counted. Don't show them as a count ("312 of 1,000"), a usage bar, a warning or a selling point anywhere. Removed from code: the monthly click cap in `logClick`, the bio link cap, Settings usage rows, the Home plan chip, the Link shortener "clicks used up" notice, the "80% of free clicks" alert and `PlanNotice`. Figma: the same removed from D1, D1b, D1d, E4, the first-time Home frames, D6b and L1/L2; the notice example went to "Archive · not in code". **Owner: run `supabase/migrations/0020_no_link_limits.sql`**: it drops the database's bio link cap, and until then a Free page can't get a 4th tagged link.

| | Free | Starter | Pro | Studio |
|---|---|---|---|---|
| Smart rules | 1 | 3 | Unlimited | Unlimited |
| Insights history (code) | 7 days | 30 days | 90 days | 90 days |
| Password / end date on links | no | yes | yes | yes |

**Known mismatch:** the landing page promises Pro "12 months" and Studio "All time" insights, but `historyDays` caps both at 90. Either raise the limits or change the wording.

Paid plans are **not on sale**: every paid button says "Coming soon" and everyone is on Free. No payment provider is wired up (Paystack is the plan). Prices (`src/lib/currency.ts`) follow the visitor's country — GH₵ Ghana, ₦ Nigeria, US$ elsewhere, whole numbers, **no currency switch** on the page. `?cur=` works only in local dev.

## Where things live

```
src/app/page.tsx                      landing page
src/components/landing/ClaimForm.tsx  claim box with the live free/taken check
src/components/landing/Shortener.tsx  free short link, no account
src/app/shorten/actions.ts            server action behind it (service role, 10/day per person)
src/app/(auth)/                       login, signup (takes ?claim=), password reset, Google
src/app/onboarding, src/app/welcome   3-step setup, then "You're live"
src/app/dashboard/                    Home, editor (Page), links, bio-links, analytics, settings
src/app/dashboard/smart               redirects to /dashboard/editor?mode=smart
src/app/dashboard/editor-actions.ts   editor server actions (add, update, duplicate, delete, reorder, preview)
src/app/[username], /[username]/[tag] public page, and bio-link tagged visits
src/app/l/[slug]/route.ts             short link redirect + click logging (service role)
src/components/editor/PageEditor.tsx  the editor: canvas = the real page; Content / Design / Smart
src/components/public/PublicPage.tsx  renders a page (public, preview and edit modes)
src/components/smart/SmartEditor.tsx  Smart panel, rule modal, "Viewing as" preview
src/components/dashboard/DashPage.tsx the white top bar + content shell every dashboard screen uses (matches Figma)
src/app/dashboard/invoices/           Invoices list, clients, one invoice ([id]), the editor ([id]/edit), server actions
src/app/i/[slug]                      the invoice link a client opens (service role, like a public page)
src/components/invoices/              InvoicePaper (the invoice itself), InvoiceEditor, switcher, send sheet, mark as paid
src/lib/invoices.ts                   invoice types, totals, status, cleaning input; invoice-summary.ts for the money numbers
src/lib/                              plan-limits, plans, currency, safe-url, site-preview, track, analytics, smart, demo
```

Local-only routes that work without Supabase (sample data with the numbers and words from the Figma frames, so the two can be compared side by side):
- The dashboard, inside the real sidebar and top bar (`DashShell`): `/demo/dash` (Home, D1), `/demo/dash/links` (D2), `/demo/dash/bio-links` (D3), `/demo/dash/analytics` (D4), `/demo/dash/analytics/l1` (D5), `/demo/dash/settings` (D6, `?plans=1` opens the plans), `/demo/dash/editor` (B1, `?mode=design` or `?mode=smart`).
- Invoicing: `/demo/dash/invoices` (`?empty=1` for F1), `/demo/dash/invoices/clients`, `/demo/dash/invoices/inv11` (one invoice, `?record=1` opens Mark as paid), `/demo/dash/invoices/inv13/edit` (`?step=1..4`), `/demo/i?id=inv11` (what the client sees).
- `/demo/onboarding`, `/demo/list`.

`/i/example` is a real, public sample invoice ("Look at an example" on the first Invoices screen).

How the dashboard matches Figma: every dashboard screen sits in `DashShell` (232px sidebar) and starts with `DashPage` (the 64px top bar). The `.dash` class in `globals.css` sets text line heights to Figma's "auto"; `.dash .page-preview` puts them back for the page preview. The page preview in the editor, onboarding and sign up is laid out at 390px (a real phone) and shrunk with CSS `zoom` to the frame size, the way Figma draws it.

## Current state

- **Positioning:** Rink is the toolkit that runs a creator's or small business's work ("Get found. Get paid. Grow."), not only a link in bio. The landing page has a Tools section: page, short links, invoices (live) and analytics (coming soon). Keep `TOOLS` in `src/app/page.tsx` honest about what is live.
- **Card styles:** every card (headings too) can override the theme in its Style tab: colours, font, shadow; headings also size and alignment. Stored in `blocks.data` (`bg`, `fg`, `font`, `shadow`, `hsize`, `align`), checked on save in `updateBlock`, drawn with `src/lib/card-style.ts`.

- **Sign up flow:** landing "Claim your link" (blocks taken names) → `/signup?claim=name` (Create account | Log in switch keeps the name) → email sign-up shows "Check your email" in place (with an Open Gmail/Outlook button, **a box for the code from the email** (`verifySignupCode`, takes 6 to 10 numbers, then goes to /onboarding like the link) and resend); the name is saved on the account (`user_metadata.claim`) so it survives confirming on another phone. Google sign-up carries it as `/onboarding?claim=`. Onboarding step 1 is prefilled from either.
- **Phones:** bottom tab bar has five tabs (Home, Page, Insights, Invoices, Shortener); your picture in the top bar (`MeButton`) opens Settings. Invoice editor on a phone is a full-screen step form with Preview toggle and the total in the bottom bar. Onboarding has a pinned Continue bar and a "See my page so far" sheet. Figma has a phone frame beside every web screen, and a "How the phone version works" note in Shared parts.
- **Landing:** shared header/footer in `components/landing/SiteChrome.tsx`; invoices section added; free shortener moved to `/shorten`.

Built and live:

- **Every dashboard screen** sits in `DashPage`: a sticky white top bar with the screen's name and its buttons, then the screen below. It cancels the layout's padding with negative margins, so keep it a direct child of the dashboard `<main>`. The page editor and the invoice editor draw their own bars the same way.
- **Editor** — the phone preview is the editor. Tap a card to edit it; inspector tabs Content / Style / Visibility; undo for delete; duplicate; new cards go to the top; website picture found automatically. Smart is the third tab (Content / Design / Smart).
- **Design panel order**: Header, Layout, Background, Font, Corners, Buttons, **Themes (small, at the bottom)**, Fine-tune colours.
- **Header options** (`theme.header` / `theme.avatar` / `theme.headerAlign`): Row, Stacked or Name only; circle, rounded or no picture; left or centred. Rendered in `PublicPage`, validated in `saveDesign`.
- **Landing** — claim box with a live free/taken check and suggestions, free no-account shortener, three steps, features, pricing, compare, questions. The app-logo wall and the Africa section were removed on the owner's instruction (Africa may come back later).
- **Google** — sign-in on login and sign-up, and "Connect Google" in Settings for email accounts. Waiting on the provider being enabled (above).
- **Smart rules work.** Verified live: `rinkbio.com/<name>?ref=whatsapp` fired the greeting, and the editor's "Viewing as" preview fires too. The weak point is **detecting the source for real traffic** — many apps send no referrer. `detectSource` in `src/lib/smart.ts` reads `?ref=`, the bio-link tag, the referrer and the in-app browser user-agent. iPhone WhatsApp cannot be detected; for those the owner should share the tagged link from Links → Where you share.
- Abuse protection on short links: per-owner rate limits, blocked domains, reports, SSRF-safe picture fetching.
- **Invoicing** (live; migration 0006 is applied). How it works:
  - Invoices live under a new **Invoices** item in the sidebar, with two tabs: **Invoices** (earnings tiles, the list with filters, money in over 6 months, who still owes you) and **Clients** (your regulars: what each paid and still owes, their invoices, "New invoice for …").
  - **New invoice** makes a draft with your usual currency, due days and ways to pay, then opens the editor: four steps, **Who → What → Pay → Look**, with "Next" at the bottom and the invoice on the left (click a part of it to jump to its step). Saves on its own.
  - **Ways to pay** (mobile money, bank, payment link, cash, other) are saved once on the page (`pages.billing.pay`) and switched on per invoice (`invoices.pay_ids`). **Look** (Clean / Bold / Classic, colour, font, logo, PAID stamp, PDF) is one look for every invoice (`pages.billing.look`).
  - **Send** gives the link, WhatsApp, email and PDF (the browser's print to PDF). Sending marks a draft as sent. The switcher at the top jumps to any invoice; the arrows step through the list.
  - **Mark as paid** records a payment (all of it or part). An invoice turns Paid when payments reach the total, and back if one is removed. Overdue is worked out from the due date, not stored.
  - The client's page has **"I have paid this"**, which only tells the owner (`client_says_paid_at`); it never marks it paid. Views are counted, not the owner's own. The owner sees a green notice at the top of Invoices and a count on the sidebar's Invoices item until they record it or press "Not yet" (`clearSaysPaid`).
  - **Download PDF** is the browser's own print box with "Save as PDF". `@media print` in `globals.css` keeps the colours (`print-color-adjust: exact`, without which the header band is dropped) and `document.title` is set so the file is named after the invoice.
  - **Sharing the link** uses `src/lib/invoice-share.ts` for the words and `src/app/i/[slug]/opengraph-image.tsx` for the picture, so WhatsApp shows the amount and who it is from instead of the Rink homepage. Drafts give nothing away and the client is never named in a preview.
  - Totals on the Invoices screen add up only the currency the owner bills in most; other currencies are listed under the tiles. A new invoice uses the currency of the last one (the first one follows the visitor's country, like prices do).

## Still to do

1. Run migration 0005 and enable Google (see above).
2. **Dashboard on a phone.** The owner reports it looks broken somewhere but has not said which screen, and it could not be reproduced. The wide tables do scroll rather than break: `src/app/dashboard/bio-links/page.tsx` (`min-w-[820px]`) and `src/app/dashboard/analytics/[id]/page.tsx` (`min-w-[600px]`). The Figma `Phone · …` frames show these as stacked cards instead — build that.
3. Fix the insights-history mismatch above.
4. Settings (D6) and Bio links (D3) are only loosely aligned with the Figma.
5. `src/components/editor/Playground.tsx` is unused — delete it or leave it.
6. Not built: custom domains, own fonts, scheduling cards, CSV export, team seats, multiple pages, social-platform connections, automated tests.
7. Invoicing next steps: decide whether invoices count against plans (they are unlimited on every plan for now and not in `plan-limits.ts`); a Settings place for the default due days (14 for now; each invoice can change it); real online payment through Paystack once it is set up; automatic reminder emails.

## How the owner wants to work (please keep to this)

- **Design in Figma first, then code**, and keep the two in sync. **Update the existing frames in the main flow** — clone the nearest frame (e.g. `B2` for a card-selected editor screen, `B1` for nothing-selected) so the sidebar, top bar and inspector chrome match, change only what moved, then delete the old frame. Never leave a parallel band of "new version" frames; he will say he cannot see the changes. Superseded designs go to the "Archive · not in code" page.
- **Change only what was agreed.** A wider rework gets rejected: in November he turned down a reworked card Style panel and renamed layouts because only the header/avatar options and moving Themes to the bottom had been agreed.
- **Plain language** in the product and in replies. No jargon in the UI.
- **Deploy to a personal Vercel only.** Never the "Greyend" team.
- **The owner types every password, authenticator code, API key and token.** Never ask for them in chat and never put them in files or commits.
- Do not buy anything. Confirm before anything irreversible.
- Do not mention competitors (Linktree) in the product or pricing.
- Run `npm run typecheck` and `npm run build` before pushing to `main` (which deploys). Stop the dev server before `next build` — they clash — then `rm -rf .next`.

## Gotchas

- **Emails and phone numbers on screen:** sign up, check your email, log in, password and resend screens show them partly hidden (`te•••••an@gmail.com`, `••• ••• 4567`) with `src/lib/mask.ts`. Only dashboard screens, where the owner is logged in, show them in full.

- A file with `"use server"` may only export async functions; keep constants elsewhere (a `/report` 500 came from this). Type-only exports are fine.
- No Supabase locally, so the dashboard cannot be opened on `localhost` — use `/demo/*` or the live site.
- Database errors from server actions should go through `friendlyDbError` in `src/lib/plan-limits.ts`.
- `/l/[slug]` and the free shortener use the **service role** client, so they work for ownerless links; RLS keeps those links out of every dashboard.
- After a deploy give Vercel a minute, then check `https://rinkbio.com` rather than assuming.

## Links = short links only (2026-11-23)
"Link tracking" (the places screen) is gone from the menu, tabs and Home ideas. `/dashboard/bio-links` redirects to `/dashboard/links`. A short link now has two things: shortening it (long link, optional **Name it**, optional custom ending) and its own data page (click a row). The place links people already shared (`rinkbio.com/you/ig`) keep working and still count; the old screen's code is dormant in `src/components/links/BioLinksScreen.tsx` and `AddPlace.tsx` (restore by re-adding a tab if wanted). Expiry date and Password options were removed from the shorten box earlier.


## Link shortener: all states, icons, link data page (2026-11-23)
- Figma section **"Link shortener (V3)"** on the V3 page now has every state: the shorten box (empty, focused, filled, checking, free, taken, not allowed, not valid, shortening, couldn't create), **"States · buttons and text boxes"** (default, hover, pressed, loading, focus, error, locked) and **"States · messages, tags and windows"** (done notices, error/notice/done bars, plan notice, status tags, copied card, windows while waiting). Sidebar says "Link shortener", the phone tab "Shortener". The old phone "Links" frame is in the Archive page.
- Every message has an icon and can be closed: `PageAlert` (red warning, yellow info, green tick), `PlanNotice` (info icon, wrapped in `Dismissible` on Links), the toast (tick + ×). Inline field notes (ending free/taken/checking) have icons but no ×, since they go away once the field is fixed.
- A short link's own page (`/dashboard/analytics/<id>`) is now `LinkDataScreen` (Clicks, Today, Top source, Top device, chart, Location, Source, Devices, Recent clicks, Delete asks first, rename pencil). Sample: `/demo/dash/analytics/dec` and `?empty=1`. `CardInsightsScreen.tsx` is now unused.
- First time on Links: `FirstLink` empty state (`/demo/dash/links?empty=1`); on a phone the whole form shows on the page. The subtitle under the title is hidden on phones.
- Not done in Figma: the two "Loading state · Links" frames still show the old skeleton; the click chart range tabs say 7/14/30 in Figma but the code uses 7/30/90 (same as Insights).

## Analytics, rebuilt to be exact and hard to game (2026-11-23)
**Owner: run `supabase/migrations/0012_analytics.sql`, `0013_analytics_tuning.sql`, `0014_analytics_ranges.sql` and `0015_analytics_hardening.sql`, in that order, in the Supabase SQL editor** (all safe to run twice). Until then the screens keep working with the older counting.
- **Counting** (`src/lib/track.ts`, migration 0012): robots and link previews (WhatsApp, Slack, Googlebot…), prefetches and HEAD requests are not counted; the owner looking at their own page is not a view; the same visitor on the same link/page twice within 8 s (link) / 30 s (page) counts once; one visitor can add at most 60 clicks (120 views) an hour; all done inside the database (`record_click`, `record_view`, server only), so the browser can never write numbers. Visitor ids are now HMAC-salted (`TRACKING_SALT`, optional env var; falls back to the server key) so they cannot be turned back into addresses. QR codes carry `?s=qr`, so a scan is counted as a QR scan, not a link click.
- **Reporting** (`link_stats`, `page_stats`): totals are added up in the database in the owner's time zone (cookie `rink_tz`, set by `TimeZoneCookie`), exactly, with no 5,000-row cut-off; they run as the signed-in person, so another person's link returns nothing. `src/lib/stats.ts` names things and works out shares; tests in `stats.test.ts`, `track.test.ts`.
- **Words**: "Card taps" = taps on cards on the page (not clicks on short links made on their own). People = each person once a day (the visitor id changes daily, so there is no "returning visitor" yet).
- **Screens**: Insights and a link's own page gained: one-line summary (platform, country, device), best day, best time, cities, browser, system, link-vs-QR, all-time totals, Download CSV (`/dashboard/analytics/export`, Starter plan and up, own data only, formula-safe).
- **Not done**: Smart-page results (needs the rule that fired to be recorded), social-account analytics (nothing connected), invoices analytics (next), a rate limit on password tries for locked links, and the Figma frames for "Where card taps come from".

## Analytics audit — to fix (2026-11-23)
**Wrong or misleading numbers:** (1) card-tap sources show "Direct" for most taps (the tap's referrer is our own page; QR visits' taps count as "link") → remember the visit's source in a short cookie and use it on the tap. (2) Home disagrees with Insights: top place/idea use referrer only (ignore tags and QR), Home reads at most 5,000 rows, cuts days at UTC and its Live clicks mixes short-link clicks with card taps → move Home onto `page_stats`. (3) "Tap rate" counts taps per view, not people who tapped. (4) Past card taps change when a card is removed or re-linked (computed from today's cards). (5) The owner's own clicks count (only views are excluded). (6) Small samples make big claims ("+100%", "best day" from 2 clicks) → minimum amounts. (7) Shared mobile networks (many people, one address and browser) can trip the 8 s dedupe and 60/hour cap on a viral link and under-count people. (8) "This week" is a rolling 7 days. (9) The change vs the earlier period uses data older than the plan's history. (10) `?ref=` / utm_source is ignored by analytics.
**Trust and safety:** (11) Privacy page wrongly says visits to your page are not counted; it also omits page visits, QR scans and the time-zone cookie. (12) No limit on password tries for locked links. (13) Rotating the browser name bypasses the per-visitor cap; no per-link ceiling. (14) Robot filter is by browser name only. (15) CSV silently stops at 50,000 rows and is not logged. (16) Click-logging failures are only console logs. (17) The SQL tests are not in the repo yet.
**Scale:** no retention or daily roll-ups (all-time counts scan every row); Home row cap. (`clicks_this_month` no longer runs on every click: clicks have no cap since 0020.)
**Product and polish:** Smart-page results; "where card taps come from" and the Home card links are not in Figma; Insights loading screen lacks the new panels; area charts cannot be stepped by keyboard; first visit refreshes once to set the time zone; dead code (CardInsightsScreen, DayChart, charts.tsx, BioLinksScreen); invoices analytics still to do.

### Audit progress (2026-11-23, later)
Done: (11) privacy page corrected; (1) card taps now carry the visit's source and QR (the page adds `?r=` and `?s=qr` to its card links; the route only trusts a plain name, and a real referrer always wins); (5) the owner's own clicks are not counted; (3) tap rate = people who tapped out of people who visited (0013); (2) Home reads the same exact totals as Insights (falls back to the old row counting until 0012 is run); (6) small-number rules in `stats.ts` (`MIN_CHANGE_BASE` 10, `MIN_FOR_PATTERNS` 20, `MIN_FOR_SUMMARY` 10: no "+100%" from 1 → 2, no "best day" from a handful, plain "Up from 4 last week" instead); (7) shared-network limits loosened in 0013 (3 s double tap, 10 s refresh, 300 clicks / 600 views an hour). A "Visits and taps: what is the difference?" card is on Insights.
Proof: `src/lib/tracking.e2e.test.ts` sends real requests through the real link route and counting code into an in-memory Postgres with the real migrations (12 checks), plus 31 earlier SQL checks, `track.test.ts` and `stats.test.ts` (`npm test`).
Still open: (4) past card taps change when a card is removed; (8)–(9); (12)–(17); the scale items; keyboard access for area charts; the Insights loading screen.
**(10) done (2026-12-02):** `?ref=` and `?utm_source=` on a page (`rinkbio.com/you?ref=newsletter`), a tagged page or a short link count as the source. `campaignSource` in `track.ts`: only a short plain name is trusted (letters, numbers, dashes or underscores, at most 30; a name given twice is ignored); known apps join that app's source (ig/insta/instagram → Instagram, tt → TikTok, yt → YouTube, x/tw/twitter → X, fb → Facebook, wa → WhatsApp, li → LinkedIn, sc/snap → Snapchat, tg → Telegram); any other name is its own source in small letters ("Newsletter" and "newsletter" count together). Order: the campaign name beats the referrer, which beats the page's handed-on `?r=`; a QR scan still shows as "QR code". Card taps carry it through `?r=`, locked links through their password page. No database change. Tests in `track.test.ts`, `stats.test.ts`, `tracking.e2e.test.ts`.

Share window: the hardcoded 'A link for each place you share' (Instagram / TikTok links shown to everyone, with nothing to track them) was removed (code and Figma E5). Tagged links like rinkbio.com/you/ig still work and are counted; the welcome steps still hand them out when someone chooses to add their link to a bio.

## Periods, filters and plan locks (2026-11-23)
Insights and a link's page open on the last 7 days. Quick chips 7 / 14 / 30 days; More: 90 days, 12 months, this month, last month, this year, all time; Custom (two dates). Filters: where from, country, device (every number and chart follows). Weekly bars over 93 days, monthly over 400. Rules live in `src/lib/range.ts` (tests in `range.test.ts`): **Free 7 days, Starter 30 (+ custom inside 30), Pro 12 months (90 days, this year, last month), Studio all time**, matching the pricing page (`PLAN_LIMITS.historyDays` / `allTime`). Open question: the pricing page lists CSV under Pro (marked soon) but the code allows Starter and up. A period the plan cannot open shows a lock and the plan that has it; asking for it anyway in the address falls back to 7 days with a note. The Home chart's 14 and 30 day tabs are locked the same way and Home only loads what the plan allows. The database side is `link_stats_range` / `page_stats_range` (0014, tested in `ranges.sql.test.ts`); until 0014 is run the screens fall back to the 7/30/90-day functions (no filters, no custom). CSV follows the same period and filters and says when it stops at 50,000 rows.
Modelled on YouTube Studio (chips + "More", Advanced mode with a date picker and filters) and Linktree (one "Last 7 days" menu, deeper analytics on paid plans).

## Analytics hardening (0015) and the rest of the audit (2026-11-24)
**Fixed:** card taps are stable (each click remembers its page, `clicks.page_id`; removing a card keeps its old taps); campaign names on a link or page (`?ref=` / `?utm_source=`) count as the source; Smart page results (`smart` on views and clicks, panel "Smart page"); filters by city, browser and system as well as where from, country, device; a per-network cap (600 clicks / 1,200 views an hour) so changing the browser name does not help; password guesses on locked links are limited (8 from one visitor, 20 from one network, 120 a link, per 15 minutes; `link_unlock_failures`); counting failures are logged (`tracking_failures`) and Insights warns when there were some in the last 24 hours; the month's click allowance, all-time totals and per-link totals are running counters (`click_counters`, `analytics_totals`, instant at any size); "Ideas for you" on Insights (`src/lib/ideas.ts`, nothing under 30 visits); phone bottom sheets for the period menu and Filter; keyboard stepping on the charts; the time zone is guessed from the request (`x-vercel-ip-timezone`) so the first visit no longer refreshes; Insights and link loading screens match the new layout; dead code removed (CardInsightsScreen, DayChart, charts.tsx, CardActions, BioLinksScreen, AddPlace, LinksExplainer, the old bio-links demo).
**Decided, not changed:** the "+x% vs last week" compares with the period just before even if the plan's history would not show it (it is a summary, not access to the old data); "People" stays once a day (the privacy page promises nobody is followed from day to day, so there is no "returning visitor"); "this month" for the click allowance is the UTC calendar month (billing, not the viewer's clock).
**Deferred on purpose:** deleting old raw events and daily roll-ups (retention). It is irreversible and not needed until the tables are very large; the counters above already removed the slow all-time and monthly counts. When it is needed: roll up per day, purge raw rows older than 400 days only for days that have a roll-up, schedule it from a protected Vercel cron route.
Not done by choice: YouTube-style extras (compare against any period, breakdown/metric pickers, saved views, alerts).

## Chart colours (brand guide palette)
Charts stay in the brand's own colours (like Linktree's one colour plus lighter shades): **orange** is the main colour for graphs, **apricot** (now a deeper #D97F14 so lines read on white) and lighter orange for the second and third series (taps on Home, the Overview taps and people lines, ring slices), **kente green** only for good news (the tap rate). No black in charts. `TONE` in `Overview.tsx` picks per number. "Ideas for you" cards can be closed (× or Hide ideas), remembered in this browser (`Ideas.tsx`). Names: "Location" (where) and "Source" (app or site) are never mixed.

## Invoices analytics audit (2026-11-24) — fixed in code, needs migration 0016
Opening an invoice link (`/i/[slug]/page.tsx`) now counts only a real client: not the owner, not a robot or link preview (`countsAsVisit` from `track.ts`), not `?print=1`, and not a repeat within 30 minutes. The count is made by the database function `record_invoice_open` (migration `0016_invoice_opens.sql`, **the owner must run it**; until then the page falls back to the old count). "Today", "overdue" and "due in N days" now use the owner's time zone (`viewerTimeZone` + `todayIn`) on the invoices pages, the bell and Home.
Still open: (a) show "last opened" and device/country on the invoice (the `last_seen_at` column is saved but not read yet); (b) the guess limit on `/i/<slug>` is still only a note (Vercel rule); (c) a test for month edges in a non-UTC zone.

## Insights stays for links; Invoices has its own tabs (2026-11-24, owner's decision)
Sidebar order is Home, Page, **Link insights**, Invoices, Link shortener, Settings (phone tab bar says "Insights"). Link insights covers the page and short links only. **Invoices has three tabs: Invoices | Clients | Analytics.** Analytics (`/dashboard/invoices/analytics`, same `InvoicesScreen` with `view="analytics"`) holds the period bar, four number tiles, money charts, Who still owes you and the Get paid faster tip; the Invoices tab is now just the list (with notices and period bar). Each product keeps its own analytics in its own tab; a later all-in-one view may come. Forms will follow the same pattern. The combined "Insights · flow" Figma idea was dropped (archived).

## Parked ideas for Link insights (2026-11-24, owner said hold)
- **New vs returning visitors:** the daily visitor id changes every day on purpose, so returning can't be worked out from it. Plan if built: record whether the browser already had the `rink_seen` cookie when a view is saved (one yes/no column + `record_view` change, migration 0017+ numbering continues after 0017), then show a "New vs returning" panel. Approximate (cookies cleared, new phone = new), pages only (short links redirect straight away), history starts the day it ships.
- **Short links overview** (all short links together: totals, ranked links, same breakdowns, period, filters, CSV): preferred home is a tab in Link shortener (Links | Analytics, like Invoices); needs a new database function that adds up clicks over all of an owner's links, a Figma design first, and a migration.
- Smaller: world map for visitors, thumbnails on Top cards, "last opened" and device/country on an invoice (the `last_seen_at` column is saved but not shown).

## Forms (built 2026-11-30, Figma section "G · Forms (V3)") — needs migration 0018
**Owner: run `supabase/migrations/0018_forms.sql`** in the Supabase SQL editor (safe to run once; it adds `forms` and `form_responses`, lets a `form` card sit on the page, and creates the private `form-files` storage bucket). Until then Forms shows "Forms aren't switched on yet" and the rest of the app is unaffected (page and editor queries never touch the new tables unless a Form card exists).
- **Menu**: Forms is after Invoices in the sidebar (orange number = answers nobody has opened). On a phone the bar is Home, Page, Invoices, Forms, More; **More** (`/dashboard/more`) holds Link insights, Link shortener and Settings.
- **Screens**: `/dashboard/forms` (first time + list + row menu), `/new` (template then name), `/[id]` (tabs Questions, Look, Share; autosaves), `/[id]/responses` (Inbox | Summary, CSV, Google Sheets shown as "Soon"). Sample-data versions live at `/demo/dash/forms…` and `/demo/f` (local only).
- **Public form**: `rinkbio.com/f/<name>` (`src/app/f/[slug]`), themed from the owner's page with overrides from the Look tab. `submitForm` (server action, service key) re-reads the form, checks it is open, validates every answer, saves files to the private bucket (3 MB each, photos, PDF, Word) and inserts the answer. A hidden "website" box catches bots; the database caps 30 answers a minute per form. `f`, `form`, `forms` are reserved usernames.
- **Form card**: block kind `form` (`data.form_id`, `title`, `subtitle`); added from the Add picker or the form's Share tab (`/dashboard/editor?addform=<id>`). It opens `/f/<name>` in the same tab. The page and editor attach the form with `withForms` (src/lib/form-data.ts); a card whose form was deleted is left off the public page.
- **Code**: question types, templates, validation, summaries in `src/lib/forms.ts` (shared by builder, public form and server); actions in `src/app/dashboard/forms/actions.ts`; components in `src/components/forms/`.
- **Rules**: no plan limits on forms; only the CSV download follows `PLAN_LIMITS[plan].csvExport` (Starter and up), same as analytics. No email alerts: the bell and the number badge only. Answers are shown in full only inside the dashboard.
- **Matched to Figma (2026-11-30, second pass)**: list is a table with filters, search, Draft/Open/Closed, "On your page", copy link, row menu (sheet on a phone); first-time, loading and "could not find that form" screens; New form is a window (sheet on a phone) with template previews; builder is one column (title card, question cards, type menu, After they send); Look has the live preview (Phone/Computer) plus accent, background, cover picture, buttons, font, thank-you, "Made with Rink"; Share has link, QR, Taking answers (stop after N answers, close on a date, one answer for each person), On your page, Delete; Answers inbox (Answers | Summary, search, All/New/Done, Mark as done) and the Summary charts; public form states (errors, sending, thank you, closed). The sidebar's active item is soft orange (Page stays grey, as in Figma).
- **Migration 0019 (run before shipping this)**: `supabase/migrations/0019_forms_settings.sql` adds the Draft status (new forms start as drafts until answers are turned on in Share), `max_answers`, `close_on` and `one_per_person`. The code reads these columns, so run it first.
- **Names and links (2026-12-01):** a form's name can repeat freely (many "Untitled form"); the link is made by Rink (`newFormSlug` in `src/lib/form-link.ts`: 8 lowercase letters and numbers, no look-alikes, like `rinkbio.com/f/k3m9x2qp`) and `createForm` / `duplicateForm` retry on the rare clash, so a name can never make creating fail. The New form "Name it" step has no Web address field. On the Share tab the link row has **Shorten** (opens the editor: Cancel / Save, format rule shown live, "Someone already uses that link name. Try another." if taken; the old link stops working). The unique rule stays on `forms.slug` only; nothing is unique on the name, so no migration. Existing forms keep their links. Figma: G5b and Phone · New form · name it lost the Web address field; G8 and Phone share show a generated link with Shorten; new frames "G8a · Share · shortening the link" and "Phone · Share · shortening the link".
- **Add picker, form card and share (2026-12-02):** the Add picker is rebuilt to Figma G10 (search box, 6-column profile tiles, Blocks rows with soft icons, More chips, "Paste from clipboard" on a phone). Selecting a Form card shows the G10b Content panel (Which form, title, small line, button words, answers so far) and the G10c Style panel (card colour, what shows, size, button look); the card on the page follows G10d. The form's Share window has a first **Share to…** tile that opens the phone's own share list (only where the browser has `navigator.share`).
- **Not built / differs from Figma**: Google Sheets ("Soon", owner wants it left that way), a phone version of the card's Style tab, a Forms card on Home; the share window on a phone is still a centred card (Figma: bottom sheet with Download QR); cover picture is stored on the form as a small picture (no separate upload); "one answer for each person" uses a cookie, so it is not foolproof.

## Landing page: Forms section (2026-12-02)
- The "Coming soon" strip (Forms, Storefront, Bookings, Connect your socials) is gone from "Everything in one place" (Figma and code). That section now has a third card, **03 · Forms** (wide on a computer, stacked on a phone).
- New section **03 / Forms** after Invoicing (`src/components/landing/Forms.tsx`, Figma L1/L2 "Forms" plus a yellow note): a live builder (Start from Booking/Order/Waitlist/Feedback, "Must answer" switches, remove, Add a question), the form as visitors see it (scrolls inside its box), and an Answers card that fills when you press **Send a test answer**. Three cards under it: 13 kinds of question, Answers added up, On your page or anywhere. Nothing is saved.
- Worded as forms for gathering anything (like Google Forms or Typeform), not bookings: the builder opens on **Contact me**, then Pre-order, Booking, Feedback; the lead lists contact me, pre-orders, bookings, sign-ups and feedback.
- Forms is in the top menu (new nav variant Active=Forms), the phone menu and the footer. Pricing has a thin top line so it separates from the white Forms section. Below 1280 px the nav has smaller side padding so the six items fit.

## Invoice templates: two templates, three looks each (2026-12-04, in code, not pushed yet)
- **Decision (owner):** exactly two templates. **Band** = today's layout (colour band on top, then the table). **Side panel** = coloured column on the left (who, number, dates, how to pay), amount due and lines on the right. Each has the same three looks the code has now: **Clean** (white band/panel), **Bold** (colour band/panel), **Classic** (black band/panel with a colour line). Colour, logo and font stay the owner's choice on top. Old invoices keep Clean/Bold/Classic and the Band layout.
- **Figma, section F (V3), bottom:** row "1 · Band" and row "2 · Side panel". Computer frames F18 Bold 738:2, F18b Clean 778:2344, F18c Classic 778:2499; F15 Bold 730:3, F15b Clean 778:2658, F15c Classic 778:2826. Phone frames: Band Bold 738:83, Clean 778:2425, Classic 778:2580; Side panel Bold 730:88, Clean 778:2743, Classic 778:2911.
- **F6 · How it looks** (443:4645) and its phone frame (443:5780) now have **Template** (Band, Side panel) and **Look** (Clean, Bold, Classic), then Logo, Colour, Font. The phone frame is taller (995 px) because of the extra Look row.
- **Removed from Figma (on purpose, not archived):** Receipt, Letter, Cards, Grid, Minimal, Statement, Poster, Studio, the "all 10 side by side" board and the old-looks F6 in the Archive page.
- **In code:** `look.layout` ("band" | "side", missing = band so old invoices do not change) in `InvoiceLook` (`src/lib/invoices.ts`, `LAYOUTS`); Template control at the top of the editor's Look step; the Side panel layout is `InvoicePaperSide.tsx`, picked by `InvoicePaper` (so the client page and PDF follow). No migration: it lives in `pages.billing.look` jsonb.
- **Choose a template window (owner, 2026-12-04):** starting a NEW invoice first shows "Choose a template" with two big previews, **Band** (selected first) and **Side panel**, and a **Use this template** button; then the editor opens with that template. Figma section F, row "New invoice · choose a template": **F25** computer window 780:2342 and phone bottom sheet 780:2683 (modelled on the New form window G5).
- **Choose a template window (built):** `src/components/invoices/ChooseTemplate.tsx`. Every "New invoice" (Invoices bar and phone button, Home card, the switcher, a client's menu) opens it first; `createInvoice` takes `layout` and saves it on the page's look. It starts on the template last used (`currentInvoiceLayout`). `/demo/dash/invoices` shows it without saving.
- **Check:** the Band frames listed above (F18 738:2, 778:2344, 778:2499 and their phones) were NOT found in the file on 2026-12-04 (only the Side panel row exists); F25 draws Band as a miniature instead. Redraw F18 if a full Band frame is wanted.

## Invoice editor: limits, growing boxes, click-to-edit, print (2026-12-04, on `staging` after the owner says push)
- **Limits** live in one place: `INVOICE_LIMITS` in `src/lib/invoices.ts` (40 lines, 12 ways to pay, title 120, note 500, pay details 160, qty 1,000,000, invoice total 999,999,999.99). `saveInvoice` re-checks them on the server; a too-big total says "That is more than one invoice can hold". Tests: `src/lib/invoice-limits.test.ts`.
- **`src/components/invoices/fields.tsx`**: `GrowBox` (text box that grows as you type, shows "108 / 120" near the limit) and `NumField` (keeps "12." while typing 12.50; refuses numbers over the limit).
- **Click a part of the invoice** (name, line, amount, way to pay, note) and the editor jumps to that box and flashes it. Paper marks parts with `data-target`, editor boxes carry `data-field`. The phone's full-screen preview is clickable too; the small live preview on the phone is not.
- **Long values**: both papers wrap or shrink long names, titles, notes, pay details and amounts (`amountScale`); Band's table switches to a stacked layout for very long amounts. Lists keep amounts on one line.
- **Print**: A4 with 12 mm margin. A Side panel invoice with more than 10 lines stacks its colour column on top when printed so nothing is cut at a page edge. The send sheet says "about N pages" past 14 lines. Repeating the table header on every page was skipped (browsers do it unreliably with this grid).
- **Own wording (2026-12-05):** `look.labels` (saved on the page's look, so reused on every invoice) renames the fixed words: title ("Invoice" -> "Quote"), Billed to, the four column names (default first column is now **Description**, then Qty, Price, Amount), Subtotal, Total. `LABELS` / `word()` in `src/lib/invoices.ts`; "Words on the invoice" boxes in the Look step. A title can have a second line (Enter); papers show it (`whitespace-pre-line`; `lines()` cleans it on save).
- **Price column always shows** (owner, 2026-12-05): long money gets smaller type; only amounts of 16+ characters move the price under the words.
- **Figma, updated in place 2026-12-05:** F6 and its phone frame got the "Words on the invoice" section; the What step frames show the second line and the "104 / 120" counter (phone); table header "Description" in every paper frame incl. F10. **Still not drawn:** the "most it can hold" message, the page-count note, line-total wrapping under the price, the Duplicate-line icon in the What step frames.
- **Columns (owner, 2026-12-05):** Look step "Columns": Quantity and Price each can be switched off, and up to 2 extra text columns added (name in `look.columns.extras`, each line's text in `item.extra[columnId]`). Description and Amount always stay. Switching Quantity off sets every line's qty to 1 so the amounts add up. Defaults: Band shows Qty and Price; Side panel shows Qty and keeps price under the description on phones (`showsColumn` in `src/lib/invoices.ts`).
- **Discount as a % or an amount (owner, 2026-12-05):** needs **migration `0023_invoice_discount_percent.sql`** (column `discount_percent`; the owner runs it). `totals()` takes the % off the subtotal when `discount_percent > 0`, else the fixed `discount`. Until the migration is run, saving a percentage fails with "Percentage discounts need a database update first"; fixed amounts keep working. The paper says "Discount (10%)".
- **Figma 2026-12-05:** F6 + phone have the Columns section; F4 + phone show the discount GH₵ | % pill. Not drawn: the paper's "Discount (10%)" line, a hidden-Qty paper, and the Side panel with extra columns.

## Copy link in the Forms and Invoices tables (2026-12-02)
- The small copy icons in the Forms table's Link column were under the row's full-size "open" link, so tapping them opened the form. They are gone (Figma G4 too). The row's ••• menu is now **Copy link** (copies, says Copied, stays on the page) and **Share…** (the share window: link, WhatsApp, X, Facebook, Telegram, LinkedIn, email; no QR). "Open" left the menu: tapping the row opens it. Same on the phone sheet.
- Invoices table ••• menu: **Copy link** (the client's rinkbio.com/i/… link) replaces "Open", for anything that has been sent (a draft has no link yet). `InvoiceListRow.url`.
- The Share window (`ShareModal`) is drawn at the top of the page (a portal): opened from the sticky sidebar it used to sit under raised rows, like an invoice row.

## Form Summary: the period button works (2026-12-02)
- The "30 days" button on a form's Summary was a drawing with nothing behind it. It is now a menu: Last 7 days, Last 30 days (start), Last 90 days, All time (Figma G12a beside the phone summary). Everything on Summary follows it (the answer count, average rating, busiest day, the chart and every question card) except Waiting for you and Last answer. The Answers tile compares with the same number of days before. All time over four months draws one bar a week.
- Worked out in the browser from the answers (`summaryFor` in `src/lib/forms.ts`, tested), with days in the owner's time zone (the old `days` from the server used UTC days). The button now also shows on a phone, as in Figma.

## Icons under the name: many, and card or icon per link (2026-11-30, not pushed yet)
- No small limit any more: up to 30 icons (`MAX_SOCIALS` in `src/lib/socials.ts`) and up to 30 cards at sign-up. Sign-up step 2 has a **Card | Icon** switch on every link (replaces the single "Show them as" switch); "Add another link" can be an icon or a card; the same app can be added twice (two LinkedIn rows). In the editor, "Make it a card" and "Show as an icon" work as before, and the 10-icon cap is gone. Saved through `cleanSocials` (known app, real link, cap).
- **Parked (owner, 2026-11-30):** a per-icon label ("Personal", "Company") and colour to tell two icons of one app apart. Taken out of code and Figma for now; it would live inside `pages.socials` jsonb, so no migration.
- Figma: E2 · Add your profiles and Phone · Add your profiles redrawn with the per-link switch and two LinkedIn rows.

- **Confirm sign-up by code first, the link too (needs a paste in Supabase):** the "Check your email" screen is six code boxes ("Enter the code we sent to te•••an@gmail.com", Confirm, the 6th number sends it by itself), then Open Gmail/Outlook, the quieter line "Or open the link in the email", and "Send a new code". `verifySignupCode` (in `src/app/(auth)/actions.ts`) checks the code and goes to /onboarding like the link does. Paste the new `supabase/email-templates/confirm-signup.html` into Supabase → Authentication → Emails → Templates → **Confirm signup** (big code first, then the button); until then the email has only the button. Keep Email OTP Length at 6. Figma: E0c and Phone · Check your email, plus "wrong or expired code" and "too many tries" frames in the bottom row of section E. Example screen without sending anything: `/demo/check-email`. The sign-up placeholder line reads "Singer, songwriter and storyteller" (no place name).

## SEO (built 2026-12-03, not pushed yet) — needs migration 0022
Goal: Rink ranks as a product, and every creator's page can be found in Google too, with an off switch for creators.
- **Migration `0022_page_searchable.sql`**: `pages.searchable boolean not null default true`. Run it on live AND staging. Until it is run the code treats every published page as searchable and saving the switch says "isn't switched on yet".
- **Settings → Account → "Show my page in Google"** (`src/components/settings/SearchableRow.tsx`, action `setSearchable`). On by default. Off = the page stays open for anyone with the link, but is `noindex, nofollow` and left out of the sitemap. Figma: D6 · Settings (`441:3567`, card `748:2344`) and Phone · Settings · Account (`510:4763`, group `748:2351`).
- **`src/lib/seo.ts`** holds the rules (title, description, canonical, who may be listed, JSON-LD) so they are tested (`src/lib/seo.test.ts`). `SITE_TITLE` / `SITE_DESCRIPTION` name Ghana, Nigeria, Kenya, South Africa and "across Africa".
- **`/robots.txt` and `/sitemap.xml`** (`src/app/robots.ts`, `sitemap.ts`): allow the landing, /shorten, terms, privacy and creator pages; disallow dashboard, demo, onboarding, auth, login/signup/reset, /link, /report, /zuribloom, and short links `/l/`, invoices `/i/`, forms `/f/`. Vercel **preview** builds (staging and branches) get `Disallow: /` and an empty sitemap, in step with the noindex header in `next.config.ts`. Sitemap is rebuilt at most hourly, up to 45,000 creator pages. Pricing has no address of its own (it redirects to `/#pricing`), so it is not in the sitemap.
- **Page tags**: the root layout sets `metadataBase`, title template, description, keywords, Open Graph and X cards. Each public page sets its own canonical (`/`, `/shorten`, `/terms`, `/privacy`) and share tags (`socialTags`). Do not put a canonical in the root layout: every page would inherit it.
- **Creator pages** (`/[username]`): title `Name (@username) · Rink`, description from the bio, canonical, profile Open Graph, `ProfilePage`/`Person` JSON-LD with their social links. `/[username]/[tag]` points its canonical at the plain page. Share picture per creator: `src/app/[username]/opengraph-image.tsx` (their colours, name, line, address). Landing picture: `src/app/opengraph-image.tsx`.
- **Landing**: `Organization`, `WebSite`, `SoftwareApplication` and `FAQPage` JSON-LD (the FAQ is the visible one, `src/components/landing/faq.ts`). `manifest.webmanifest` added.
- **Never listed**: dashboard, sign-in/sign-up (`(auth)`), onboarding, welcome, `/link`, `/auth`, `/demo` (layouts send `noindex`), unknown addresses (404).
- **Not changed on purpose**: visible landing copy (the hero line does not say "Africa"; only the footer does). Changing it needs Figma first. Idea for later: "Built for creators, freelancers and small businesses across Africa." under the hero.
- **Done 2026-12-03:** migration 0022 run on live and staging; rinkbio.com added to **Google Search Console** (Domain property, verified by a TXT record `google-site-verification=…` on `@` in Namecheap Advanced DNS) and **Bing Webmaster Tools** (verified by a CNAME `5c75438b0b40ef9d19fb1c4cbd6940d6` → `verify.bing.com` in Namecheap); `https://rinkbio.com/sitemap.xml` submitted in both. **Keep both DNS records**: removing them un-verifies the site. **Still to do:** after a few days check Search Console → Pages, inspect one creator page with URL inspection, and test a WhatsApp/X link preview.

## Cookie notice (added 2026-12-05)
- `src/components/CookieNotice.tsx` (in the root layout): bar at the bottom of public pages with **Only essential** / **Accept all** and a Privacy link; hidden in `/dashboard`, `/onboarding`, `/demo`. Choice is the cookie `rink_consent` (`all` | `essential`, 12 months); helpers and tests in `src/lib/consent.ts` / `consent.test.ts`.
- The optional "seen this page" cookie (`rink_seen`, `SeenMarker`) is only set after **Accept all**; **Only essential** deletes it. Sign-in, time-zone and the choice cookie are essential and always set.
- Privacy page lists the cookies and has a "Change your cookie choice" button that brings the bar back.
- Figma: section Z · Shared parts, frame "F · Cookie notice" (desktop + phone).
- Not decided: Paystack's own checkout will set its cookies on its page; mention in the privacy page when subscriptions ship.

## Subscriptions: design stage (2026-12-05, not built yet)
- Owner decisions: **default currency is US dollars**; the **country in Settings → Account** picks the currency (Ghana = cedis, everyone else = dollars for now; naira is open, because the Paystack account is Ghana-based). Plans also get a flag + code currency dropdown next to Monthly/Yearly (like Selar's pricing page). Build the screens first with **no payment connected**.
- Figma (V3 page, section D, next to D6b): **Plan and billing is now a summary page** (plan name, notes, price, Upgrade / Manage billing / Cancel plan, Payment method card, Receipts); the list of plans only opens in the **Choose a plan** window after Upgrade (study: Mobbin web paywalls, owner's reference screenshot). D6 Account has a **Country** row. Frames at y 12900 / 14400 / 15900 (x steps of 1560): You are on Pro, Payment failed, Renew by mobile money, Cancelled, Cancel Pro window, Manage billing window, Choose a plan window, Pay for Pro (cedis, dollars), Add payment method (mobile money, card). Not drawn yet: **phone versions** of all of these.
- Mobile money in Ghana is paid by hand each period (no auto-renew); cards renew by themselves. Paystack test keys come after the owner finishes the Paystack account; key goes into Vercel (staging only) typed by the owner.
- "Show my page in Google" switch (default on) and the SEO basics (sitemap, robots, titles, share previews) are already live (migration 0022).

### Several payment methods (design done 2026-12-05, not built)
- Rules drawn: a person can save many methods (mobile money numbers and cards). One is the **Default** (charged first), one can be the **Backup** (tried if the default fails; the person is told), the rest are just saved. Row menu: Make default, Use as backup, Rename, Remove. Cannot remove the default without choosing a new one; cannot remove the only method while on a paid plan (offer Add another / Cancel Pro). Mobile money never renews by itself (reminder email 3 days before); cards renew by themselves. Adding may take GH₵1 to check and give it back. Expired and "expires next month" states warn on the card row and in a note; a failed payment offers "Pay with another method".
- Figma: section D, rows below the earlier subscription frames (y 17400 list states, 18900 add states, 20400 remove / rename / pay-another): "D6b · Methods · ..." ; phones in section M at y 8200: "Phone · Payment methods · 1..5".
- Research used: Mobbin web (Google Ads primary + backup, Meetup/Quicken default tag, Xero methods list, update-card windows).
- Build idea: table `payment_methods` (owner, kind card|momo, brand/network, last4 or masked number, expiry, provider token from Paystack, is_default, is_backup, nickname); only the provider token is stored, never card numbers or PINs; migration 0024.

## Invoice templates you can save (owner idea 2026-12-05, designed in Figma, NOT built yet)
- **Problem:** the look (words like "Description"/"Qty", columns, "Under your name", colour, font, logo) is one copy on the page (`pages.billing.look`) shared by every invoice. Renaming a word changes every new invoice and also old ones when opened.
- **Update 2026-12-05 (owner):** a saved template keeps EVERYTHING about the look too: colour, font and logo as well as words, columns, the line under the name and Band/Side panel + Clean/Bold/Classic, so coming back to it the invoice is already filled in. Figma now shows the steps in order: the editor with the button (computer F3–F6; phone: a ⋯ menu in the top bar of Phone · New invoice · 1 with "Save as template" and "Delete draft", 443:5440), **F26 · Save as template** window drawn over the editor (819:3631) and phone sheet over the editor (819:4035), **F26a** phone ⋯ menu (819:3932), **F26b · Saved** toast (computer 819:4134, phone 819:4437).
- **Decision (owner):** a **Save as template** button in the editor's top bar, right of the **Draft** pill (Figma F3, F4, F5, F6: "Button · Save as template"). It opens **F26 · Save as template** (computer 817:2384, phone sheet 817:2578): name, a plain list of what is kept (words, columns, the line under the name, the look) and what is not (clients, ways to pay and logo are remembered on the account anyway; items, amounts and dates are new each time), and a checkbox "Start new invoices with this template".
- **Choose a template window (F25, 780:2342 and phone 780:2683)** now also lists **Your templates** (name, "Default" pill, ⋯ menu for Rename / Make default / Delete, radio) under Band and Side panel.
- **Build plan:** each invoice keeps its own copy of the look (new `look` jsonb on `invoices`, old invoices get the page's look copied once so they never change); editing words/columns changes only that invoice; saved templates are a list on the page (`billing.templates`, max ~10; name, words, columns, tagline, layout/template look, `isDefault`); a new invoice starts from the picked template or the default; colour, font and logo stay the account brand default. Clients and pay methods are already saved on the account (client picker, `billing.pay`): keep them. Needs a migration (run it myself in Chrome per the rule).
- **Not drawn yet:** Rename/Delete windows for a saved template; the phone step frames 2–4 have a different top bar (Close / Preview) with no ⋯.
