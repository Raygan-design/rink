# QA round — where we are (written 2026-12-07)

Anyone (another session, another agent) can pick this up from here. Nothing below is fixed yet unless it says so. Everything is on `staging` only; owner has said "Not yet" to pushing `main`.

Owner rule: small/technical bugs → fix myself. Big things, product decisions, new features → report to the owner first, do not build.
Before commit: stop dev server (`loop-dev`, port 3100), `npm run typecheck`, tests, lint, `npm run build`. Push to `staging` only.

## Testers
Raw reports (where they could be written) are in `/private/tmp/claude-502/s/235881239764/scratchpad/`:
`forms-qa/{salon,organiser,customer,rules,access}/report.md`, `qa-bio/`, `qa-links/`, `qa-settings/`, `qa-pay/`, `qa-landing/`.
Payments and Settings agents could not write report.md; their findings are condensed below.

Reports IN: Forms salon, organiser, customer, rules (photographer), payments, settings.
Reports STILL RUNNING when this was written: Forms keyboard/access, link-in-bio, short links, landing + sign-up/sign-in. Check each report.md / agent output and add findings here.

## DONE so far (first batch, committed to staging)
- Open redirects fixed: shared `src/lib/safe-next.ts` (+test) used by login, callback, confirm, done, verify.
- Card links (Tip/Video/Music/WhatsApp…): `https://` added, web links only, same blocked-address checks as Link cards (`editor-actions.ts` checkCardUrl); public page only links web addresses; unfinished cards stay off the live page.
- Reserved usernames extended (report, shorten, welcome, rink, rinkbio, www, robots.txt…).
- Forms: email typo check, real-date check (year 1900–2100), ticks can't repeat, phone trunk-zero and doubled country code, CSV keeps +233 phones and negatives readable (still guards formulas), bot box renamed `contact_pref` (forms and report page), failed Send scrolls to and focuses the message, phone box min width + wraps at large text, "Send another answer" resets phone fields, Send label wraps (44px min), link box keeps dashes while typing and "Shorten" → "Change", max answers 0/negative = no limit (cap 100000), email-alert wording states the 10/hour cap, Answers: failed-save message shows on laptop, picks clear when filter/search changes, Esc closes delete dialog.
- Settings: two-step/backup-code windows use useModal (focus trap, Back closes); the "save your codes" window can only be closed with its own button; `replaceBackupCodes` adds new codes before removing old ones.
Everything else in the SMALL list above is still open (tick the ones above off before continuing).

## SMALL — fix myself (list below; items under DONE are finished)
Forms (public form, FormFill.tsx / forms.ts)
- Failed Send error appears at top of form off-screen; scroll/focus it; keep focus after failed send (inputs disabled while sending).
- Phone box collapses to 0 width at large text on narrow phones (stack country code).
- `phoneAnswer`: keeps leading 0 after +233/+234, doubles code for "233…"/"00233…".
- Email regex accepts `a@x..com`, trailing `,` or `.`.
- Half-typed date/time silently sent blank (badInput); date accepts 0001 / 2026-02-31 (round-trip check).
- File error always says "too big" (wrong type, empty); hint "Pictures or PDF" but Word/txt allowed.
- Over-long text cut silently (3000 / 200) — add counter or message.
- Hidden bot box named `website` could be autofilled → rename.
- "Send another answer" doesn't reset `locals`/`codes`.
- Tick options: dedupe + cap length server-side.
- Choice/radio groups: arrow keys, one Tab stop; file picker needs visible focus; field border contrast (#D5D7DA); tap targets < 44px (stars, Send, Done/Closed, remove-file).
- Send-button label of 30 chars overflows on phone; autocomplete=name on name box.
- Case-different duplicate choices get no warning; empty question label goes live as "Untitled question"; dropdown with all-blank options saves empty.
Forms (owner side)
- Link box eats dashes/spaces while typing (slugify on every key; FormShare.tsx).
- Max answers: 0/-5/2.7/huge turn into odd values (FormShare.tsx).
- Visitor date picker has no min.
- Switches 38x22 and label not tappable (forms/ui.tsx); many phone tap targets < 40px.
- Look at unread counts disagreeing (5 vs 3) — check if demo-only.
- "Shorten" button → "Change"; phone header cuts the form name.
- Forms list table collapses at ~1024–1180px (FormsTable.tsx COLS) — BUG-big per tester but is a layout fix.
- Responses (ResponsesView.tsx): error `<p>` is `lg:hidden` so failed save is silent on laptop; picks stay picked when filter/search changes; "Mark as done" in All filter doesn't advance; Esc doesn't close delete-answers dialog; first row tinted on phone; FormRowMenu `flip` ignores server result; search misses displayed dates/phones/accents; "Busiest day" uses browser day; waitlist rows all say "No other answers".
- `csv.ts`: apostrophe added to phones starting with "+" and negative numbers (skip for digit-only values).
- Close date uses UTC day (say "midnight UTC" or store zone); `saveForm` returns ok if 0 rows changed; dashboard pill says "Open" for full/past-date forms; email text says "A file was attached" but files aren't attached; Settings text says "We email you each time" but there is a 10/hour cap (say so).
- Draft/closed/full forms still send title+questions to browser; links are case-sensitive (`/f/Mini-Sessions` 404).
- Editing options/deleting a question on a live form hides old answers — warn when form has answers.
Payments (billing)
- Landing yearly "Save up to 22%" vs differing % per currency; three feature lists disagree (plans.ts, Closing.tsx, SHORT in SettingsParts); `BillingPlans.tsx` unused; demo billing dates stale (Pro monthly GH₵99 vs code 85; period_end already past).
- "Most popular" vs "Most picked"; billing tap targets 33–36px.
Settings / account
- Backup-codes "save these" window can be dismissed (backdrop/X/Esc) with no check → ignore dismissal on that step.
- `replaceBackupCodes` deletes then inserts (failed insert leaves zero codes) → insert then delete old.
- React 19 clears uncontrolled forms after an error (change email, username, change password, delete).
- Settings windows don't use `useModal` (focus trap, Back closes, focus return).
- Log-out dialog should say it signs out all devices; `aria-pressed` on show/hide password; reset-link life wording (30 vs 10 min); raw Supabase English errors in `updatePassword`.
- Contrast: orange #FF5A36 on white 3.10:1 (links, "Forgot password?", white-on-orange buttons), green badge 2.76:1; tap targets < 44px.
- Open redirects: `safeNext` + redirects in `/auth/callback`, `/auth/confirm`, `/auth/done`, `/login/verify` only block leading `//` (`/\evil.com`, `/%09/evil.com` pass) → compare `new URL(next, origin).origin`.
- "Don't ask again 30 days" pre-ticked → untick.

Forms keyboard/access tester (report IN)
- Question type bottom sheet (FormQuestions.tsx TypePicker) ignores Back, no Esc, no focus trap/return → use `useModal` (was marked BUG-big).
- `flush()` in FormDraft.tsx has no try/catch around `saveForm`: offline leaves "Saving…" forever; "Not saved" has no retry button.
- Focus drops to BODY: Enter on collapsed question card, deleting a question, Esc on window opened from row menu.
- Switches invisible in forced-colors (ui.tsx); no headings on forms screens; "Saved" not announced (aria-live) and error reason only in `title` (FormTopBar.tsx); row menu items lack `role=menuitem`; reorder not announced, grip 16x16.
- Contrast: accent #FF5A36 3.10:1, New pill 2.81:1, green badge 2.76:1, muted #717680 on #F9FAFB 4.36:1, danger text 4.44:1. Tap targets: grip, Rename 95x23, Back/Preview 36, Share 34, tabs 32, swatches 32.
- Reload with window open leaves extra history step; open/close 5 times adds 5 junk steps; Back with desktop popover open leaves page.
- Label of only spaces accepted (blank card title); changing choice → short answer silently deletes options; limits silent (160/200/80 chars, 30 options) with no counter.
- Look tab at 280px scrolls sideways ("Remove" button); builder top bar overflows with 200% text spacing.
- Dialog focus lands on Close not heading; page behind dialog not inert; Preview link opens new tab but named only "Preview".
- Ideas: undo for delete question; two tabs editing = last save wins; reduced-motion ignored by switch transition and smooth scroll; no dark mode.

Short links tester (report IN; 32 scenarios; demo + code)
- Links list counts every click row per load (`clicks(count)`), week query `.limit(20000)`, O(n²) loop (src/app/dashboard/links/page.tsx:16-27).
- Sparkline days use server time zone, insights uses viewer's; "Made 12 Nov" is UTC (src/lib/link-items.ts:15-21, analytics/[id]/page.tsx:51).
- Custom ending starting `zuribloom-` hijacked by sample redirect (src/app/l/[slug]/route.ts:15); no reserved-word check at creation.
- Search covers only a 14-char label (search `utm_campaign=` finds 0); no sort/paging (LinksList.tsx `shown`).
- No destination length cap (10k URL → header error/500) → cap ~2000 + try/catch (safe-url.ts, l/[slug]/route.ts).
- Create form and edit dialog wiped after an error (src/app/dashboard/actions.ts:27-49).
- Delete dialog doesn't say a "From your page" link will break its card; says "taps" vs "clicks".
- Create form link field lacks inputMode=url/autoCapitalize/spellCheck; ending `pattern` lacks `title`; desktop has no live free/taken check.
- Below 640px Paused/Expired pill hidden (paused link looks active); short link/insights title/top bar truncated at 320px.
- Robot filter false positives (Slack/Discord in-app, names ending "bot") and misses python-httpx/Iframely (src/lib/track.ts:25).
- `track.ts` falls back to fixed salt "rink-dev-salt" if no secret set.
- Desktop Edit/Delete dialogs don't move focus in/return focus (LinksList.tsx) → useModal.
- Wording: 300/day cap message, public shortener says "That email address isn't valid." for mailto.
- BIG: visitors on one mobile carrier count as one (hash = IP+UA+day; same hash within 3s dropped; 300/h per hash, 600/h per link per network) → clicks/uniques undercounted (0015_analytics_hardening.sql:163-168, track.ts:46-55). Owner decision.
- BIG/SECURITY: manual blocklist, no Safe Browsing; public landing shortener (10/day/IP, no CAPTCHA, no owner) invites phishing; own-domain loops via subdomain/%6c not caught.
- Ideas: CSV/bulk import, UTM builder, tags/folders, sort, QR as SVG/hi-res (560px), real 404/410 + noindex for /link/* states.
- Works well: atomic click counting, 302 no-store, tracking failure doesn't block redirect, no raw IP stored, bad URLs blocked.

Landing + sign-up/sign-in tester (report IN; 46 scenarios; full report at scratchpad/qa-landing/report.md)
- Open redirect: `safeNext` only rejects leading `//`; `/login?next=/%5Cevil.com` redirects to evil.com. Same check in src/app/(auth)/login/verify/page.tsx:10, src/app/auth/done/page.tsx:13, LinkDone's `window.location.replace` → one shared helper rejecting `\` and control chars (FIX FIRST, small).
- Landing invoice demo at 280/320px: "Price for line" inputs 24/14px wide, price reads "GH₵ 1!" (src/components/landing/Invoicing.tsx).
- Cookie notice covers ~40% of a 640px phone, blocks the hero claim form, Show password and Terms link (src/components/CookieNotice.tsx).
- Tap targets under 40px: Mark as paid / Not yet (30), line-remove (24), must-answer toggles (34x20), cookie "Privacy page" link (82x16), support@ links, "Change your cookie choices".
- No skip link; 4 `<header>`/`<footer>` in landing from mockups; FAQ buttons lack aria-controls; success `Notice` lacks role=status (forms.tsx).
- Pricing hard-coded twice (Closing.tsx, plans.ts); feature lists differ; landing says "Prices in cedis" though currency.ts has others.
- Landing doesn't link /zuribloom or an invoice demo; footer headings hidden on phones; "Questions" duplicates nav.
- Signup: "password1" accepted, no typo hint (gmial.con), `a@b.c` passes server regex, `ama@gmail` only rejected after server round trip.
- Raw `error.message` shown (resend 60s); no resend cooldown timer; two-step "Contact us" has no link; reset email "10 minutes" must match Supabase.
- Claim input only ~94–134px wide at 280–320; logged-in `/signup?claim=` loses claim (middleware.ts); no autofocus on desktop.
- BIG/SECURITY: account enumeration (requestReset "There is no Rink account…", signup "already an account"; `accountExists` scans up to 5000 users until migration 0011 is run); no app-level lockout on login/verifyLoginCode/verifyBackupLogin.
- Works well: masking, no console errors, no horizontal overflow, SEO tags, keyboard FAQ, autocomplete attrs.

Link-in-bio tester (report IN; 37 scenarios; full report scratchpad/qa-bio/report.md)
- SECURITY (small to fix, do early): Tip/Video/Music/Photo/WhatsApp card links and social icons never validated — `javascript:` accepted and put into `<a href>` (editor-actions.ts:166-221, PublicPage.tsx:76,372, socials.ts:21). Reuse safe-url checks; auto-add `https://` (Tip placeholder `paystack.com/pay/you` has no https → 404 at rinkbio.com/<name>/…; blocks.ts:41). YouTube host check accepts `evilyoutube.com`; `completeOnboarding` saves theme without `saveDesign` checks and `url(${bgImage})` unquoted.
- Reserved usernames incomplete: `report`, `shorten`, `welcome`, `robots.txt`, `favicon.ico`, `sitemap.xml`, `rink`, `rinkbio`, `www` show "is yours" (brand.ts:20).
- Unfinished cards show as dead cards on the live page (Tip no URL, WhatsApp no number, Photo no photo, Video/Music no link) (PublicPage.tsx:419 filter).
- Card titles have no limit/counter in editor (server cuts at 80, editor-actions.ts:172); Name field no counter.
- Editor at 1366 with Tip card: long title wraps one word per line; 60-char word clipped (PublicPage.tsx:210); "Viewing as" wraps.
- Contrast: `readableOn` (utils.ts:88) white on brand orange 3.1:1; Soft theme flip countdown ~2.2:1; footer 2.9–3.5:1.
- Perf: `/demo/list` preloads 9 font files (~215KB) — only theme font needed (layout.tsx); Google favicon per link card (no lazy, PublicPage.tsx:285); no card cap, `reorderBlocks` one UPDATE per card (editor-actions.ts:225); public pages `Cache-Control: no-store`.
- `/Zuribloom` (capital Z) 404s; pasting a number only says "Paste a link"; local WhatsApp numbers starting 0 give broken `wa.me/0801…` (PublicPage.tsx:68).
- Taps on Tip/Music/Video/WhatsApp/Map/social icons skip `/l/slug`, not counted in insights.
- A11Y: social icons labelled with raw key ("instagram", "apple-music") (PublicPage.tsx:507); tap targets (social 40, share Close 32, drag handle 24, swatches 28, editor preview icons 18); card focus ring fixed dark on dark themes; "Drag to reorder" does nothing for keyboard; Move buttons not announced.
- Wording: Unicode domains refused with "look-alike characters"; tel: gets generic "isn't valid"; username box silently strips chars (Arabic → empty box); Schedule greyed "Starter · soon".
- BIG/SECURITY: CSP is Report-Only with `unsafe-inline`/`unsafe-eval` (hardening, owner decision).
- Ideas: unfinished-card warning, auto https, "Call me" card, +234 helper.
- Works well: text escaped, /l/ redirect safe, share sheet traps focus, undo works, no sideways scroll ≥280px.

## BIG — tell the owner, do NOT build without a yes
Forms
1. Max answers not atomic (count then insert): 19 + 10 simultaneous gave 29. Needs an SQL function/lock.
2. A script can fill all slots (no per-IP limit/captcha). Per-IP limit or Turnstile.
3. Uploaded files stored with browser's content type; type OR extension passes. Require both, set type from allowlist, magic bytes.
4. Deleting an account leaves clients' files in the bucket; `deleteForm` skips files beyond 5000 answers.
5. Photos 3–8 MB from phones fail the 3 MB limit; needs in-browser shrinking (feature).
6. Select all / mark all done / delete all for hundreds of answers; "Show more" only adds 20; all 2000 answers sent to the browser; counts disagree past 2000.
Payments (no real provider or webhook exists yet — the flow is pretend)
7. Test payments fail open (`testPayments = VERCEL_ENV !== "production"`): any non-production host lets a signed-in user "pay" and get Pro free → needs an explicit flag.
8. Renewals/cancellations/grace expiry only run when the owner opens Settings; no billing cron.
9. Catch-up charging after months away; double-charge race (no lock/idempotency); MoMo default with card backup charges the card silently; charge + subscription + plan not one transaction; failed charges never recorded, no retry in grace days.
10. Landing prices hard-coded in cedis; Nigerian shown ₦ but billed US$ (billing is GHS or USD only); terms say "Ghana cedis".
11. Downgrade leaves all Smart rules active; plan switch not pro-rated/confirmed; no refund/chargeback/VAT wording; receipts lack business name/number/tax (owner already has Nigerian billing/receipt decisions open).
12. Future webhook rules: HMAC on raw body, re-verify with provider, unique reference, bind reference to user, check amount/currency.
Settings / account (security)
13. Two-step login is enforced only in middleware, not RLS/`requirePage` (password alone can read data directly against Supabase).
14. `/reset-password` lets any logged-in session set a new password without old password or alert.
15. Login fixation via `/auth/done#access_token=…` / `/auth/session`.
16. Lost phone: Settings can't turn two-step off after backup-code login (needs fresh app code).
17. Forgot-password/signup answers leak whether an account exists.
18. Google-only accounts skip re-checks; password change doesn't sign out other sessions; per-IP-only rate limits not on Settings actions; `email_changed` alert goes to old address and says "Forgot password"; backup-code hashes/trust cookie keyed with service role key (rotation kills codes); trusted devices can't be listed/revoked.
19. `deleteAccount` leaves storage files (avatars, form uploads, feedback screenshots); delete text omits forms/answers/invoices/payment methods; no export before delete; old username freed instantly with no hold.
Feature ideas (owner decides): keyboard shortcuts in Answers, answers inbox state kept on refresh, CSV with read/unread + links + sortable ratings/dates, forms list sort/multi-select/Rename/QR, "x spots left"/waitlist, per-form share image, draft saved in sessionStorage, salon booking template variant, undo + move up/down buttons in builder, export my data / sessions list / notification prefs in Settings.

## Not yet tested / still open
Real DB features (form answer email, backup-code login, reminder cron) cannot run locally. Migrations 0026–0028 are on staging only; run on live (`rink`, qwpekudkjisuptjqwzfz) when the owner says go to main. Owner adds CRON_SECRET in Vercel.
Figma drift list is in HANDOFF.md.

## Next steps
1. Wait for / read the remaining four reports; append findings above.
2. Fix the SMALL list in batches (forms first, then settings, billing wording, auth redirects), keeping tests green.
3. Add a short "QA round" note to HANDOFF.md, commit, push `staging` only.
4. Send the owner the BIG list as plain-language questions.

## QA round 2 (2026-12-07, after round 1) — what changed
Six testers (forms: salon, organiser, customer on a phone, abuse/rules, keyboard/access; landing + sign-up/sign-in). Reports are in the scratchpad `forms-qa2/*/report.md` and `qa-landing2/`.
Migrations 0029, 0030, 0031 are run on **staging only** (rink-staging). Run all three on live when the owner says go to main.
- **Forms (public):** answers saved through the locked `form_submit` (max answers can't be beaten by simultaneous sends; falls back to the old save if 0029 isn't installed); per-visitor hourly limit 25 per form / 100 in all (0031); gate checked before files upload; file bytes checked against the ending, stored type and name set by the server; big photos shrunk in the browser (`src/lib/shrink-image.ts`); text caps, only tick boxes may send lists; phone codes for more countries; email check stricter; one-per-person hides "Send another answer" and shows the thank-you on reload; closed message keeps line breaks.
- **Forms (owner):** CSV link fixed (was a 404); link change asks first and saves through the draft (no false "changed in another window"); date "can't be in the past" and number limits (smallest, biggest, whole) in the builder, on in the booking template; delete-question asks first; close day = midnight West Africa time everywhere; answers list refreshes when you return to the window; search finds what the owner sees (phones in any form, dates, ratings); "Select all", Done → "Handled"; tab says Answers; deleting a form only removes files if the form was really theirs.
- **Accessibility:** type picker and New form windows trap focus (Esc/Back close); radio groups are one Tab stop with arrow keys; menu items have roles, Home/End; switches visible in forced colours and 44px tappable; contrast: grey text #666C77, danger #C9261A, outline/soft buttons pick a readable text colour; real focus ring on form inputs; sr-only h1 in the builder; FAQ aria-controls.
- **Sign-in / sign-up:** same message whether or not an email has an account (sign-up, forgot password); rate limits per address (`src/lib/auth-limit.ts`, in memory per server); weak-password list and "did you mean gmail.com?" hint; "don't ask again" starts unticked; Google keeps `?next` and the claimed name, cancel says so; accents become plain letters in link names, bad names refused; raw server errors replaced; backup codes fail closed without a secret.
- **Still open / owner decisions:** brand orange contrast; no real payment provider; two-step enforced only in middleware; real bot protection (captcha keys); direct-to-storage uploads; HEIC conversion; per-country phone lengths; seats vs answers; undo for deletes; keep a half-filled public form after Back.

## QA round 3 (landing, sign-in, sign-up, forgot password, devices) — 7 Dec 2026
Fixed: monthly-first pricing, active Choose Starter/Pro buttons (-> /signup?plan=…), plan pick saved on the account (savePlanInterest, no charge while payments are off), "Choose your plan" row in the welcome window, Terms + Privacy rewritten, cookie notice vs menu, claim box focus ring/paste cleanup, repeated ?claim= crash, rate limit no longer extends its own lock, offline message on auth forms (works before JS loads), reset signs out other devices + security email, same reply for repeated reset requests, "Already have an account?" on Check your email, 72-char password cap, no-JS claim form fallback, Log in in footer.
Open (owner): orange #FF5A36 contrast (3.1:1); /reset-password accepts any logged-in session (should it need the old password?); one-time email links used up by mail scanners; per-email limits (limits are per IP, in memory); /link/not-found and bad links return 200; /favicon.ico 404; CSP is report-only; invoice times use the server zone; large-text (150–200%) clipping at 320px; ~90 tab stops in landing mocks; shortener success path untested (no service key locally).


## QA round 4 — "fix everything" (10 Dec 2026): what changed
Seven fix agents re-checked the repo first and only did what was still open. Backup of the code before they started: local branch `backup-before-fix-agents-2026-12-10`.
Migrations run on **staging only**: 0042 (reorder_blocks), 0045 (billing safety), and the `links_overview` function that is part of 0030. **Not on live yet.** Run 0029–0045 (everything after 0028) on live when the owner says go to main.
- **Google reCAPTCHA v3 on the free shortener** (keys in Vercel for Production and Preview). Seen working on staging.
- **Link in bio:** exact YouTube host check, shared theme check, 60-card cap, one-call reorder, WhatsApp country picker, "Unfinished card" warning, counters, social icon names and 44px size, `/Zuribloom` redirects to lowercase.
- **Short links:** list uses `links_overview` (no per-click counting), search/sort/Show more, forms keep typed text after an error, dialogs trap focus, no 500 on a bad destination.
- **Forms public:** hidden forms send nothing but the closed message, lowercase redirect, "from this browser" wording, half-typed date/time message, named error summary, focus kept while sending, alert email wording and the one "More answers are coming in" email.
- **Forms owner:** list sort / multi-select / Rename / QR, "Full"/"Ended" pills, Undo for deleted questions, Move up/down, Needs-a-label warnings, counters, inbox state kept in the address, bulk actions across 500+, Read column and ISO dates in CSV (export route now uses `formCsv`), unread badge counts all answers.
- **Settings and sign-in:** two-step checked on every dashboard screen (middleware and requirePage), backup code works for new codes and turning two-step off, trusted devices cancelled by a password change plus "Forget trusted devices", AUTH_SECRET support, email-change alert to both addresses, login links only sign in the browser that asked, log out everywhere or this device only, delete-account wording plus "Download my data first".
- **Billing (pretend flow made safe):** needs `ENABLE_TEST_PAYMENTS=1`, one-transaction charge, daily billing cron (07:30), retries on day 1/3/6, MoMo reminder emails, upgrade pays the difference and downgrade waits for period end, receipts with number and printable page, webhook signature helper ready. Smart rules over a plan's limit are now paused (`paused_by_plan`) after a downgrade.
- Fixed by hand: form background image uses `cssUrl()`, the 60-card constant could not be exported from a server file (build error), unused import removed.

### Owner to-dos before main
1. Run migrations 0029–0045 on live (rink project) in order.
2. Vercel env: `AUTH_SECRET` (different for live and staging; do not change later), `ENABLE_TEST_PAYMENTS=1` on Preview/staging only, `CRON_SECRET` (both), `RESEND_API_KEY` (both), reCAPTCHA keys (done), `SAFE_BROWSING_API_KEY` (if wanted).
3. Decide: brand orange contrast (suggested `#E0431F` or `#D93A17`; green badge text `#0F6B49`), real payment provider, prices (proposal 4f3b6d0), counting social-icon taps, caching public pages (not possible with per-visitor greetings), saving a half-filled public form, database-level two-step (SQL is in a comment in src/lib/session.ts).
4. Figma needs updating for all the UI changes above (Figma first rule).

### Not done on purpose (feature ideas / decisions)
CSV/bulk import and UTM builder for links, tags/folders, QR as SVG or 1024px, "x spots left"/waitlist, per-form share image, salon booking template variant, notification preferences, sessions list.
