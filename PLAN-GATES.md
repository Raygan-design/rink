# Plan gates: what each plan gets, and what the code does today

Source: the "Rink Pricing Planner" claude.ai artifact (saved doc `pricing/plan`, 16 Dec 2026). Prices are in HANDOFF.md ("Prices locked"). This file is the build list for restricting features. **Status 17 Dec 2026:** limits and card locks are built and enforced (staging only, behind `PLAN_LIMITS_ON` plus the database flag). The current, fuller state is in HANDOFF.md under "Plans, upgrading and limits: where it stands". Not yet enforced: font count, hiding "Made with Rink" on the server.

## Numbers per plan

| Limit | Free | Starter | Pro | In code today |
|---|---|---|---|---|
| Invoices a month | none (can't make invoices) | 10 | unlimited | not counted |
| Forms | none | 4 | unlimited | not counted |
| Answers | none | unlimited | unlimited | not limited (owner, 16 Dec: Google Forms is free) |
| Saved clients | none | 10 | unlimited | not counted |
| Invoice templates | none | 1 | unlimited | 10 for everyone (`TEMPLATE_LIMIT`) |
| Page insights history (visits and clicks only) | 7 days | 90 days | all time | free 7, starter **30**, pro all |
| Smart page rules | 0 | 0 | unlimited | free **1**, starter **3**, pro unlimited |
| Fonts | 1 | 3 | unlimited | not counted |
| Link password and expiry | off | on (planner) | on | **off for everyone** (`linkProtection: false`) |

## Features by plan (planner ids in brackets)

**Free:** link-in-bio page, short links, 7 days analytics, themes, layouts, buttons and colours, header and background styles (`d_header`), link, heading, note, now, tip jar, WhatsApp, photo, video, music and map cards, social icons, 2-step login, feedback, sources in analytics.

**Starter adds:** invoices (`i_make`, `i_pay`, `i_opened`, `i_look1`, `i_analytics`), forms (`fm_make`, `fm_starts`, `fm_answers`, `fm_files`, `fm_look`), saved clients (`c_list`, up to 10), 1 saved invoice template (`i_templates`), fonts (`d_fonts`), photo as page background (`d_bgphoto`), countdown card, deeper analytics (`a_deep`, `a_filters`, `a_range`, `a_ideas`), link management (`l_manage`, `l_data`, `l_protect`), remove "Made with Rink" on pages, invoices and forms (`p_footer`, `i_footer`, `fm_footer`).

**Pro adds:** QR codes (page, short link and form QR, since 18 Dec 2026), all-time analytics, analytics CSV (`a_csv`), forms CSV (`fm_csv`), invoices CSV (`i_csv`), smart page rules (`s_rules`, `s_preview`, `s_results`), form card, unlimited saved invoice templates, several looks (`i_looks`), QR count (`q_count`) and QR (`q_qr`: the planner's check says this should be Free), unlimited everything above.

**Not offered yet (planner "off"):** recurring invoices (after launch), automatic email reminders (owner wants it Pro), own domain, team seats, scheduling cards, extra pages, own fonts.

## What to change in code (in this order)

1. `src/lib/plan-limits.ts`: Starter `historyDays` 30 → 90, `smartRules` 3 → 0, Free `smartRules` 1 → 0 (check what Free users already have first: pause, never delete), `csvExport` true only for Pro, `linkProtection` true for Starter and Pro. Add the new numbers (invoices a month, forms, answers, clients, templates, fonts).
2. Enforce limits **on the server when something is created** (invoice, form, answer, client, template), not only in the screen. Two open tabs must not get past the limit.
3. Gate invoices and forms for Free (today everyone can make them). Existing Free users who already have invoices or forms keep them and can still open and export them; they just can't make new ones.
4. Gate cards: Countdown Starter; Form Pro (the Tip jar and WhatsApp cards are free for everyone since 18 Dec 2026); photo background Starter (the code has no gate for any of these today).
5. Page footer ("Made with Rink") switch: not built yet; Starter and above.
6. Show locked features with the look in Figma section "H · Locked features (V3)": tag (Starter or Pro), faded switch, blurred sample for charts, usage bar for limits, upgrade window. Tapping a locked thing opens the upgrade window, never a dead end.
7. `src/lib/plans.ts` and `src/lib/currency.ts` still describe the old plans and cedi prices (35/45 and 70/85). Replace with the planner values (US$4/US$8 monthly, US$3/US$6 yearly; Ghana pays GH₵48/GH₵96 and GH₵36/GH₵72 at a fixed rate of 12).
8. The Figma "Choose a plan" window (D6b) still shows the old plans and prices: update it in place.

## Invoice history is never limited

The days limit applies to page and link insights only. Invoice totals, money owed and old invoices stay on every plan, forever (tax records, chasing late payers). Plan cards say "page insights" so nobody reads it as invoices.

## Downgrade rule (decided in the engineering review)

Going down a plan never deletes or hides data. Over-limit items stay readable and exportable; the person just can't add new ones until they are back under the limit.

## Decisions
- Answers: unlimited on every plan (16 Dec).
- Downloads (insights, forms, invoices CSV): Pro only; owner chose to keep it (16 Dec).
