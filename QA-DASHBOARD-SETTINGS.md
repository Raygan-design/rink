# QA plan: Dashboard Home and Settings (logged in)

Scope: first-time screens, the "You are live" welcome window, Home numbers, notifications, Settings (Account, Security, Billing and plans, Domain), two-step login, change email, change phone, change username, delete account, and the plan pick that comes from the landing page.

How to use: each scenario has an ID, steps, and what should happen. A tester marks Pass / Fail / Blocked and writes what they saw. Severity: **S1** loses data or money, or lets the wrong person in; **S2** blocks a task; **S3** wrong wording or a rough edge; **S4** polish.

Test on STAGING (`rink-staging`) with test accounts only. The tester never types a real password or a real card: the owner signs in. Billing runs in test mode there ("pretend money").

## 0. Set-up and accounts

| Account | State |
|---|---|
| A-new | Just signed up, page made 1 minute ago, no cards, no invoices, no visits |
| A-busy | Page with 6 cards, visits and taps this week and last week, 3 invoices (one paid, one late), 1 form, 2 short links |
| A-free | Free plan, no payment method |
| A-pro | Pro plan (monthly), card saved, mobile money saved |
| A-failed | Pro plan, last payment failed (grace period running) |
| A-ending | Pro plan, cancelled, ends in 5 days |
| A-2step | Two-step login ON, 10 unused backup codes |
| A-google | Signed up with Google (no password set) |
| A-phone | Has a verified phone number |
| A-nonGH | Country set to Nigeria or Kenya (pays in US$) |

Devices for every section: phone 375×812, small phone 320×640, tablet 768×1024, laptop 1440×900. Also: dark colour-scheme emulation (the site stays light), 150% text, keyboard only, slow 3G, offline.

## 1. First time on Home (A-new)

| ID | Steps | Expected |
|---|---|---|
| H1 | Finish onboarding | Land on `/dashboard?welcome=1`; the "Your page is live" window opens over Home |
| H2 | Look at Home behind the window | Title reads "Welcome, <first name>"; no fake numbers; setup steps shown (live, share, invoice, card) |
| H3 | Page views, Card taps cards | Show 0 and a calm "nothing yet" line, no "-100%" or "NaN" |
| H4 | Money cards | Show **GH₵0** (cedis), not US$ (fixed 7 Dec); "Nothing out right now" |
| H5 | Chart area | Empty-chart illustration, not a broken axis |
| H6 | Phone preview card | Shows the real page, "Live" pill, correct link, card count, look name |
| H7 | Reload twice | Setup steps keep their ticks; Welcome window does not come back after closing |
| H8 | Open the link in a private window | Page opens; refresh Home: Page views is now 1 within a minute |
| H9 | Own visit | Visiting your own page while signed in does NOT add a view |
| H10 | Name with accents or long name ("Ọlá Bé …" 60 chars) | Greeting does not overflow; first name is picked sensibly |
| H11 | No display name | Greeting falls back to username, never "undefined" |

## 2. The "You are live" window

| ID | Steps | Expected |
|---|---|---|
| W1 | Copy button | Copies the link; button says "Copied"; works when the clipboard is blocked (in-app browser fallback) |
| W2 | Instagram / TikTok rows | Copy a link ending `/ig` or `/tt`; the note says where to paste it; row gets a tick |
| W3 | WhatsApp row | Opens WhatsApp with the message and your link |
| W4 | "Skip for now", ✕, Esc, tap outside, Android/browser Back | All close it; `?welcome=1` disappears; reload does not reopen it |
| W5 | After doing any step | "Skip for now" is joined by "Done" |
| W6 | Focus | Focus moves into the window, stays inside while open, returns to Home after (known gap: check) |
| W7 | Phone | Sheet from the bottom, safe-area padding, copy button full width, 44px targets |
| W8 | Screen reader | Dialog is announced with its name; link is readable |
| W9 | "Choose your plan" row, no plan picked | Shows "Choose your plan / You are on Free"; opens `/dashboard/settings?plans=1` and the plans window opens by itself, then the address tidies to `?tab=billing` |
| W10 | Came from landing with Pro yearly | Row says "Your Pro pick is saved. Nothing was charged…"; account keeps `plan_interest = pro:yearly`; browser storage cleared |
| W11 | Same as W10 but confirmed the email on ANOTHER phone | Pick still shown (it lives on the account) |
| W12 | Plan param tampering (`plan=admin`, `billing=weekly`) at signup | No pick saved; no crash |
| W13 | Two tabs open at `?welcome=1` | No double save, no error |

## 3. Home when busy (A-busy)

| ID | Steps | Expected |
|---|---|---|
| B1 | Numbers | Page views, taps, money this month, waiting to be paid match the data (cross-check against invoices and the click log) |
| B2 | Week-on-week change | Up/down arrow and % correct; "Up from 1 last week" wording; division by zero shows a dash, not Infinity |
| B3 | Range tabs 7 / 14 / 30 days | Free plan: 14 and 30 show a lock; clicking a lock explains the plan, does not break |
| B4 | Chart | Visits and taps lines; hover and tap tooltips; today is included; time zone correct near midnight (test with the browser set to Lagos, Nairobi, Johannesburg, Accra) |
| B5 | Card tiles open | Each stat card opens its detail page (Insights, Invoices) |
| B6 | Late invoice | "Waiting to be paid" counts it; late wording is right; link opens it |
| B7 | Currency mix | Invoices in two currencies: totals use the most-used currency and say so |
| B8 | Very large numbers (1.2M views, GH₵ 9,999,999) | No overflow; compact formatting |
| B9 | Slow load | Skeleton shown, no layout jump |
| B10 | Refresh while a number changes | No flicker to zero |
| B11 | Share page button | Opens share options: copy, WhatsApp, QR; the link is correct |

## 4. Notifications bell

| ID | Steps | Expected |
|---|---|---|
| N1 | New account | Bell has no dot; panel says nothing new |
| N2 | After events (client opens invoice, client says paid, payment failed, plan ending) | Bell shows a count; each item says what happened in plain words and links to the right place |
| N3 | Mark read / open | Count goes down; stays down after reload |
| N4 | Many items | List scrolls; no overflow on 320px |
| N5 | Keyboard and Esc | Panel opens with Enter, closes with Esc, focus returns to the bell |

## 5. Navigation shell

| ID | Steps | Expected |
|---|---|---|
| S1 | Every sidebar link on laptop | Goes to the right page; current page highlighted |
| S2 | Phone bottom bar and "More" | All sections reachable; New invoice button floats above the bar |
| S3 | Me menu | Shows name; log out works and Back does not show the dashboard again |
| S4 | Direct URL while logged out (`/dashboard/settings`) | Redirects to login and returns after login (`?next=`) |
| S5 | Logged in, open `/login` and `/signup` | Redirected to the dashboard |
| S6 | Account with NO page yet (signed up, not onboarded) | Opening `/dashboard` sends to `/onboarding`; no crash |
| S7 | Two-step on, not yet verified this session | Dashboard URLs redirect to the code screen first |

## 6. Settings: Account tab

| ID | Steps | Expected |
|---|---|---|
| A1 | Open Settings on phone | A list first (Figma), then each section; Back returns to the list |
| A2 | Change name: valid, empty, 60+ chars, emoji, only spaces | Saves or shows a plain message; the greeting updates |
| A3 | Searchable toggle (show page in search) | Saves; reload keeps it; the public page tag changes (`noindex` when off) |
| A4 | Change username: valid | Page moves to the new address; old address stops working or is explained; share links updated |
| A5 | Change username: taken, reserved, 2 chars, uppercase, trailing dot, ends like `.png` | Same rules as onboarding; clear message |
| A6 | Change username twice quickly / in two tabs | No duplicate, no half-state |
| A7 | Change username while a short link or QR already printed | Behaviour is explained (old `/l/` short links keep working) |
| A8 | Change password: correct current, wrong current, too short, 73+ chars, weak list, same as old | Right message each time; wrong current gives a neutral message; other devices signed out and a "password changed" email arrives after success |
| A9 | Change password for A-google (no password) | Offers "set a password by email link", not a broken form |
| A10 | "Email me a link instead" | Sends the reset email; message is the same whether or not rate limited; link works (see section 10) |
| A11 | Change email: new valid email | Code goes to the NEW address (and a notice to the old one); screen shows masked emails only |
| A12 | Change email: same email, someone else's email, typo ("gmial"), uppercase, spaces | Plain message; no hint whether the other address has an account |
| A13 | Change email: wrong code, expired code, right code, resend, cancel | Each path clear; "Cancel" returns to a clean state; resend has a cooldown |
| A14 | Change email with "secure email change" (old + new must confirm) | "Half done" notice after the first link; finishes after the second |
| A15 | Change email then use the old one to log in | Old email no longer works; new one does |
| A16 | Security email | Old address gets "your email was changed" with what to do if it was not you |
| A17 | Time zone cookie | Dashboard dates follow the browser's zone; cookies blocked does not cause a refresh loop |
| A18 | Offline while saving | A plain message; typed values kept; no error page |
| A19 | Double click on every Save | One save only |

## 7. Settings: Security tab

### Two-step login (authenticator app)
| ID | Steps | Expected |
|---|---|---|
| T1 | Turn on: QR shown, code typed right | "Two-step login is on"; backup codes offered; the next login asks for a code |
| T2 | Turn on: wrong code, expired code, blank, spaces/dashes inside | Clear message; QR stays; can retry |
| T3 | Turn on, then close the window half way | No half-enabled state; can start again |
| T4 | Setup key (typed instead of QR) | Works in an authenticator app |
| T5 | Backup codes: shown once, copy/download/print | Ten codes; the screen says to keep them safe; the two-step "I saved them" step must be confirmed before closing (two-step window) |
| T6 | Back button while codes are showing | Does not lose the codes before they were saved (fixed in round 1: re-check) |
| T7 | Log in with a backup code | Works once; the same code a second time fails; count drops |
| T8 | Make new backup codes | Old ones stop working; needs the password or a code |
| T9 | Turn off two-step | Asks for the password (or a code); then login no longer asks for a code; security email sent |
| T10 | Turn off with wrong password | Refused, neutral message, rate limited after repeated tries |
| T11 | Lost phone: no authenticator, has backup codes | Log in with a backup code, then turn off or move to a new phone |
| T12 | Lost phone AND no backup codes | The login page offers a way out (email link or support); no dead end; see the forgot-password note |
| T13 | Trusted device ("remember this device") | Skips the code for the set time; bound to this account; cleared on turn off and on password reset |
| T14 | Code typed with the wrong clock (30s drift) | Accepts the neighbouring code or says "check your phone's clock" |
| T15 | Rate limit: 10 wrong codes | Locks for a minute with a plain message; correct code works after waiting (the lock does not extend while waiting) |
| T16 | Two-step and password reset | Reset link signs in, then still asks for the code before showing the form |
| T17 | A-google with two-step | Works the same; the code is asked after Google |
| T18 | Middleware: URL skipping | With two-step on, pasting `/dashboard/...` before the code never shows data |

### Phone number
| ID | Steps | Expected |
|---|---|---|
| P1 | Add: +233 24 123 4567, 0241234567, +2348012345678, +254712345678, letters, too short | Right numbers accepted and shown consistently with one country code; bad ones refused plainly; no doubled country code |
| P2 | Code by text: right, wrong, expired, resend | Clear; cooldown; no cost surprise |
| P3 | Add a number that belongs to another account | Neutral message; no hint who owns it |
| P4 | Remove / change phone | Works; shown masked (`+233 ••• ••• 567`) |
| P5 | Phone reset path | Not offered anywhere in the UI (switched off); direct calls are rate limited |

### Delete account
| ID | Steps | Expected |
|---|---|---|
| D1 | Open Delete account | Danger area; says exactly what is deleted (page, cards, short links, forms and answers, uploaded files, invoices, stats) and that it cannot be undone |
| D2 | Wrong password / blank | Refused |
| D3 | Type-to-confirm (if present) wrong word | Button stays off |
| D4 | Confirm | Signed out; public page gives 404; short links give "doesn't exist" (404); invoice links stop; form links stop; uploaded form files are removed from storage |
| D5 | A-pro with an active plan | Subscription is cancelled first or the screen warns; no further charge |
| D6 | Log in again with the same email | Fails neutrally |
| D7 | Sign up again with the same email and the same username | Works; the username is free again (or the rule is stated) |
| D8 | Double click, Back, two tabs | No half-deleted state |
| D9 | A-google | Confirmation does not need a password that does not exist |
| D10 | Delete with an invoice that clients still hold links to | Client link shows a plain "not available" page |

## 8. Settings: Billing and plans

Staging only, test mode ("pretend, no real money moves"). On the live site paid plans are not open: "Choose" saves a pick.

| ID | Steps | Expected |
|---|---|---|
| L1 | Free account, Billing tab | Plan card "Free · Your plan"; note "Paid plans unlock more"; **Upgrade** button |
| L2 | Plans window opens with **Monthly** first and selected | Monthly before Yearly; yearly tag says "save up to N%" with the right N for the chosen currency |
| L3 | Currency select GHS ↔ USD | Prices follow `PRICES`; the line under it explains why you pay that currency; "country not set" case handled |
| L4 | Country: set Ghana, Nigeria, Kenya, South Africa, none | Ghana → cedis; every other country → US$; message after save names the currency; wrong code (`XX`) refused |
| L5 | Live site: click "Choose Starter / Pro" | Message "Saved: Pro, monthly. Nothing was charged…"; window closes; nothing charged; pick stored on the account |
| L6 | Test mode: Choose Starter, no method saved | Opens "Add a way to pay" first, then the pay screen |
| L7 | Add mobile money: MTN / Telecel / AirtelTigo with 024…, 054…, 026…, wrong network, non-Ghana number, short number | Accepts valid Ghana numbers only; masked display (`024 *** 4567`); duplicate refused |
| L8 | Add card: Visa test 4242, Mastercard 5555, anything else | Only the test cards in test mode; masked; duplicate refused; never shows a full number; limit 8 methods |
| L9 | Pay: success | Receipt created, plan changes at once, period end date right (monthly +1 month, yearly +1 year), toast, Billing screen updates |
| L10 | Pay: failure test (test tools) | "Payment failed" pill, grace end date (7 days), plan kept in grace, notification and email |
| L11 | Pay twice quickly (double click, two tabs) | One charge, one receipt (known risk: re-test the double-charge guard) |
| L12 | Switch Monthly ↔ Yearly | Price, next bill date, receipts all correct; proration wording honest |
| L13 | Upgrade Starter → Pro, downgrade Pro → Starter, → Free | Each says what changes and when; downgrade keeps access to the end of the paid period |
| L14 | Cancel | Plan shows "Ends <date>"; page features stay until then; "Keep <plan>" button resumes it; email confirms |
| L15 | After the end date | Page moves to Free; nothing deleted; paid-only features switch off with a plain note (Smart rules over limit, history window, footer) |
| L16 | Resume after cancel | Plan continues; next bill date right |
| L17 | A-failed: "Pay again" / change default method | Works; failed pill clears |
| L18 | Payment methods: rename (nickname), make default, make backup, remove default, remove last | Rules: cannot remove a method an active plan needs without a replacement; backup used when default fails |
| L19 | Expired or soon-to-expire card | Warning with "Update" |
| L20 | Receipts list | Newest first; amounts, currency symbol, dates, method; download or view; no negative or zero rows |
| L21 | Renewal job (period end passes) | Charges once; creates one receipt; failed → grace; no double charge |
| L22 | Nigeria account | Pays US$; screen says so; no ₦ price shown for plans; invoices may still use ₦ |
| L23 | Test tools (staging only) | Visible only in test mode; not on live |
| L24 | Live site | No test tools, no "pretend" text, no fake card |
| L25 | Layout 320/375/768/1440, keyboard, screen reader | No overflow; dialog traps focus; Esc closes; prices announced; buttons ≥ 44px |
| L26 | Landing → Choose Pro yearly → signup → welcome → billing | Same pick appears everywhere; Monthly/Yearly kept; the plans window opens on the right choice (known gap: does it preselect? note what happens) |

## 9. Settings: Domain tab

| ID | Steps | Expected |
|---|---|---|
| M1 | Free / Starter | Explains it needs Pro; no broken form |
| M2 | Pro: add `mybrand.com`, `www.mybrand.com`, `bad domain`, `rinkbio.com`, `https://x.com/path`, uppercase, IDN | Valid ones accepted with DNS steps; bad ones refused plainly; own domain refused |
| M3 | DNS steps and Verify | Clear records to add; "Not found yet" vs "Connected"; re-check works |
| M4 | Remove domain | Page still works on rinkbio.com |
| M5 | "Soon" label | Matches what is really built |

## 10. Login and session behaviour around the dashboard

| ID | Steps | Expected |
|---|---|---|
| X1 | Log out in one tab, use another | Next action sends to login with a plain message, nothing lost silently |
| X2 | Session expires while on a form | Redirect to login; after login returns to the same place; typed data warning |
| X3 | Password changed on another device | This device is signed out at the next request |
| X4 | Reset by email link while logged in as someone else | Switches to the reset user with a clear screen; no leak of the other account |
| X5 | Open `/reset-password` while logged in the normal way | Goes to Settings → Security (needs current password) |
| X6 | Reset link: valid, used twice, expired, garbled, in Gmail's in-app browser, on another phone | Valid works once; others say "This link didn't work" with "Send a new link" |
| X7 | Reset, then check inbox | "Your Rink password was changed" email; other devices signed out |
| X8 | Back button after log out | Does not reveal dashboard content |
| X9 | Open dashboard on two phones | Both work; changes in one show in the other after refresh |

## 11. Permissions and data safety (S1 checks)

| ID | Steps | Expected |
|---|---|---|
| Z1 | Account A opens an ID or slug from account B (`/dashboard/invoices/<B id>`, `/dashboard/forms/<B id>`) | 404 or "not yours"; never B's data |
| Z2 | Call server actions with B's ids (change name, delete, cancel plan) | Refused |
| Z3 | Billing data | Only masked values appear in HTML and network responses; no tokens |
| Z4 | Security alert emails | Do not include passwords, codes or full numbers |
| Z5 | Rate limits | Login, reset, username check, codes: limited per address, plain message, unlock after a minute |
| Z6 | Masking | Anywhere reachable before login or confirming a send uses `maskEmail` / `maskPhone`; inside the dashboard the owner sees full values |
| Z7 | `?next=` abuse after login (`//evil.com`, `https://…`, `/\evil`) | Always lands on a local page |
| Z8 | HTML in name/bio/username fields (`<script>`, `"><img>`) | Shown as text everywhere (Home greeting, notifications, emails) |

## 12. Cross-cutting checks (run on every screen above)

- **Devices:** 320, 375, 768, 1440; landscape phone; no sideways scroll; touch targets ≥ 44px.
- **Text size:** 150% and 200%; nothing clipped or overlapping.
- **Keyboard:** Tab order, visible focus, Esc closes windows, Back closes windows (not the page), focus returns after closing.
- **Screen reader:** every field labelled, errors announced (`role=alert`), success announced (`role=status`), dialog names.
- **Colour:** contrast ≥ 4.5:1 for text (the deeper orange), error and success not by colour alone; forced-colors mode.
- **Network:** slow 3G, offline mid-save, request hangs, server error → plain message, typed data kept, no error page.
- **Wording:** plain language, no jargon ("authenticator" explained), no "undefined"/"NaN"/raw database text.
- **Money:** symbol and code consistent (GH₵, US$, ₦), thousands separators, no floating point errors (0.1 + 0.2), negative and zero cases.
- **Dates and time zones:** Accra, Lagos, Nairobi, Johannesburg; near midnight and month ends; the plan "ends in N days" wording.
- **Console and network:** no errors or warnings; no failed requests; no personal data in URLs.
- **Double actions:** double click, two tabs, back and forward, refresh in the middle.
- **Emails sent:** each action that should send one does, once, with correct wording, masked details, and working links (check the staging inbox).

## 13. Known gaps to re-check (from earlier rounds)

1. Plan preselect: the plans window does not yet preselect the picked plan and period (only the saved note); decide if it should.
2. Welcome and "See my page" dialogs set `aria-modal` but may not move or trap focus.
3. Settings and Welcome time zone cookie when cookies are blocked.
4. Deleting an account: confirm uploaded form files and invoice links are cleaned up.
5. Double-charge and renewal job are described in the billing handoff as open risks; test them first when a payment provider is connected.
6. Two-step is enforced in middleware only; confirm with a direct server-action call that data is not returned before the code step.
7. Payment provider is not chosen yet; every L-case that touches real money is "test mode only" until then.

## 14. Exit rule

No S1 or S2 open; every S3 either fixed or logged for the owner; the retest of anything fixed passes on all four screen sizes.
