# Plan gates: what each plan gets, and what the code does today

Source: the "Rink Pricing Planner" claude.ai artifact (saved doc `pricing/plan`, 16 Dec 2026). Prices are in HANDOFF.md ("Prices locked"). This file is the build list for restricting features. **Status 18 Dec 2026:** limits and card locks are built and enforced on staging. **The database flag `app_flags.plan_limits` is the switch** (`PLAN_LIMITS_ON` is only a fallback; see HANDOFF.md "The plan switch"). Migrations 0056 to 0065 are not on live yet (0065 = the database lock for Free QR numbers; run once, in order, never alone: `docs/go-live-checklist.md`). Parts marked "being finished" are still being worked on. The "In code today" column below was the 17 Dec picture; where it disagrees with the lists under it, the lists are right.

## Numbers per plan

| Limit | Free | Starter | Pro | In code today |
|---|---|---|---|---|
| Invoices sent per plan cycle | none (can't make invoices) | 10 sent, 10 open drafts | unlimited | a slot is used the first time an invoice is sent (0066, database trigger). Drafts are free. Deleting never gives a slot back. Sending again never counts again. |
| Forms published per plan cycle | none (keeps the ones already open) | 4 | unlimited | a slot is used the first time a form is published (0066). Drafts, closing, reopening, editing, resharing and copying a draft are free. Deleting never gives a slot back. |
| Answers | none | unlimited | unlimited | not limited (owner, 16 Dec: Google Forms is free) |
| Saved clients | none | 10 | unlimited | enforced (0056) |
| Invoice templates | none | 1 | unlimited (no cap anywhere) | enforced (0058); Starter can update its one template; Pro has no cap |
| Page insights history (visits and clicks only) | 7 days | 90 days | all time | free 7, starter 90, pro all (0058) |
| Smart page rules | 0 | 0 | unlimited | when on: 0 / 0 / unlimited (0058); off: 1 / 3 / unlimited |
| Fonts (by access order) | first font only | first 3 | all 6 | being finished (0063); 0058 counts different fonts per page |
| Link password and expiry | off | on | on | on for Starter and Pro when the switch is on |

## Features by plan (planner ids in brackets)

**Free:** link-in-bio page, short links, 7 days analytics, themes, layouts, buttons and colours, header and background styles (`d_header`), link, heading, note, now, **tip jar, WhatsApp**, photo, video, music and map cards, social icons, 2-step login, feedback, sources in analytics, the first font.

**Starter adds:** QR codes (page, short link and form QR, the Story image, and QR scan counts `q_count`; Free has none, since 18 Dec 2026; with limits off everyone keeps them), invoices (`i_make`, `i_pay`, `i_opened`, `i_look1`, `i_analytics`), forms (`fm_make`, `fm_starts`, `fm_answers`, `fm_files`, `fm_look`), saved clients (`c_list`, up to 10), 1 saved invoice template (`i_templates`), fonts (`d_fonts`), photo as page background (`d_bgphoto`), countdown card, deeper analytics (`a_deep`, `a_filters`, `a_range`, `a_ideas`), link management (`l_manage`, `l_data`, `l_protect`), remove "Made with Rink" on invoices and forms (`i_footer`, `fm_footer`). **On the public bio page it cannot be hidden on any plan yet** (`p_footer`: not built; owner to decide).

**Pro adds:** all-time analytics, analytics CSV (`a_csv`), forms CSV (`fm_csv`), invoices CSV (`i_csv`), smart page rules (`s_rules`, `s_preview`, `s_results`), form card, unlimited saved invoice templates, several looks (`i_looks`), all 6 fonts, unlimited everything above.

**Not offered yet:** recurring invoices (after launch), own domain (shows "Coming soon"), team seats, scheduling cards, extra pages, own fonts. (Invoice reminder emails to clients exist today; whether they become a paid feature is open.)

## What to change in code (in this order)

1. `src/lib/plan-limits.ts`: Starter `historyDays` 30 → 90, `smartRules` 3 → 0, Free `smartRules` 1 → 0 (check what Free users already have first: pause, never delete), `csvExport` true only for Pro, `linkProtection` true for Starter and Pro. Add the new numbers (invoices a month, forms, answers, clients, templates, fonts).
2. Enforce limits **on the server when something is created** (invoice, form, answer, client, template), not only in the screen. Two open tabs must not get past the limit.
3. Gate invoices and forms for Free (today everyone can make them). Existing Free users who already have invoices or forms keep them and can still open and export them; they just can't make new ones.
4. Gate cards: Countdown Starter; Form Pro (the Tip jar and WhatsApp cards are free for everyone since 18 Dec 2026, migrations 0059 and 0060); photo background Starter. Built (0058).
5. Page footer ("Made with Rink") switch on the public bio page: not built; cannot be hidden on any plan yet. Owner to decide: build it for Starter and above, or drop the promise.
6. Show locked features with the look in Figma section "H · Locked features (V3)": tag (Starter or Pro), faded switch, blurred sample for charts, usage bar for limits, upgrade window. Tapping a locked thing opens the upgrade window, never a dead end.
7. `src/lib/plans.ts` and `src/lib/currency.ts` still describe the old plans and cedi prices (35/45 and 70/85). Replace with the planner values (US$4/US$8 monthly, US$3/US$6 yearly; Ghana pays GH₵48/GH₵96 and GH₵36/GH₵72 at a fixed rate of 12).
8. The Figma "Choose a plan" window (D6b) still shows the old plans and prices: update it in place.

## Invoice history is never limited

The days limit applies to page and link insights only. Invoice totals, money owed and old invoices stay on every plan, forever (tax records, chasing late payers). Plan cards say "page insights" so nobody reads it as invoices.

## Downgrade rule (decided in the engineering review)

Going down a plan never deletes or hides data. Over-limit items stay readable and exportable; the person just can't add new ones until they are back under the limit.

## Decisions
- Answers: unlimited on every plan (16 Dec).
- Downloads (insights, forms, invoices CSV): Pro only; owner chose to keep it (16 Dec). "Download my data" (the full account export) is separate and stays on every plan.
- Old forms keep taking answers and files after a downgrade (18 Dec).
- Billing: mobile money email 3 days before renewal; grace 7 days from the period end.


## How the Starter limits work (0066, owner decisions 18 Dec 2026)
- **The cycle** is one month counted from the day the subscription started (UTC midnight; a short month uses its last day). A yearly plan still counts month by month. Late renewal keeps the same days. New Starter, or Pro to Starter, starts at zero; work done on Pro is never counted. With no subscription row, the calendar month is used.
- **Invoices:** the slot is used the first time `sent_at` is set. The app and the database read the same number (`my_send_usage`). Full (10 of 10): sending is blocked with a friendly message and the Upgrade window; drafts still work (up to 10 open at once; the 11th says "You have 10 drafts. Send or delete one to start another."). Free cannot create invoices.
- **Drafts:** a "Draft" stamp lies across the paper; print and PDF only after sending; the public link of a draft is not shown to anyone but the owner.
- **Sent invoices:** client and number are locked. Items can be changed with a plain note about what the client sees. When money is recorded, amounts are locked: the message says why and offers "Undo payment" (Money received, "Mark as not paid"). Works on every plan and never touches the slot.
- **Forms:** new forms start as drafts. Publishing a form for the first time uses a slot. Full (4 of 4): publishing a new form is blocked; forms already open keep working. Editing the questions of a published form that has answers asks first: "Keep editing" or "Make a copy" (the copy is a draft).
- **Before the limits go live:** invoices already sent and forms already published do not count (they are marked `counted_at = 'epoch'`). Anything done while the switch is off never counts.
- Database objects: `plan_usage`, `invoices.counted_at`, `forms.counted_at`, `count_first_send`, `send_usage_of`, `my_send_usage`, `limit_window`, triggers `invoice_plan_limit`, `invoice_send_count_trg`, `form_plan_limit`. The old `invoice_usage` table and `accounts.time_zone` are left in place and unused.
