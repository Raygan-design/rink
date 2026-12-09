# Pricing proposal (Claude's version, 9 December 2026): for the owner to review

Interactive version (change limits and prices, copy your answers back): https://claude.ai/artifact/S1Ly2jEyhmfYKSp7SDvsYh
**Status: a proposal only. Nothing below is built. The app still has the old Free / Starter / Pro (Smart rules and insights history only).**

## Rules that stay
- Links, short links, QR codes and clicks are unlimited and free on every plan (owner, 2 Dec 2026). The shortener is free for all.
- Nothing is ever deleted when a limit is reached or a plan ends. Extra form answers keep arriving and stay safe; the owner is asked to upgrade to read them. What someone already styled stays on their page, but is not editable on Free.

## The three plans (option B, "business tools earn their keep")
| | Free | Starter | Pro |
|---|---|---|---|
| Price per month, yearly / monthly (US$) | 0 | 3 / 4 | 6 / 8 |
| Price per month, yearly / monthly (GH₵) | 0 | 35 / 45 | 75 / 90 |
| Invoices a month | 3 | 15 | Unlimited |
| Automatic invoice reminders | No | Yes | Yes |
| Saved invoice templates | 1 | 5 | 10 |
| "Made with Rink" on invoices | Shown | Your logo | Removed |
| Forms | 2 | 10 | Unlimited |
| Form answers a month | 100 | 1,000 | 5,000+ |
| Email me new answers | No | Yes | Yes |
| Page fonts | 3 | 6 | 6 + upload your own (soon) |
| Custom colours, backgrounds, per-card styling | No | Yes | Yes |
| "Made with Rink" on the page | Shown | Removed | Removed |
| Smart page rules | 1 | 3 | Unlimited |
| Insights history | 7 days | 30 days | All time |
| CSV download | No | Yes | Yes |
| Own domain | No | No | Soon |

The owner suggested about 4 invoices a month on Starter. Claude set Free at 3 and Starter at 15 because competitors give far more (Zoho about 40 a month, Wave unlimited) and a limit that low pushes people to a free rival. The interactive page has a dial for this.

## Open questions for the owner
1. Footer removal on Starter (Claude's pick, the cheapest hook) or Pro only?
2. Free users and custom colours / per-card styling: paid only (pick), keep free, or colours free and per-card styling paid?
3. Invoice and form limits: the numbers above.
4. Free trial of a paid plan (pick: none), failed-payment wait (7 days today), when paid plans open.
5. Currency outside Ghana: US dollars only (pick); naira only once the payment account can charge it.

## Research behind it (9 Dec 2026; "unverified" = could not be confirmed on the company's own page)
- Link-in-bio: a link page, unlimited links and basic analytics are free almost everywhere. First paid hooks: footer removal (as low as US$3 a month at Milkshake; Carrd US$9 a year), custom domain, longer analytics, then business tools. Beacons US$10 / 30 / 100; Linktree about US$7-9 / 14-17 / 30-35 (unverified); Stan US$29 / 99 with no free plan.
- Invoicing: Wave and Invoice Ninja give unlimited invoices (Ninja: 5 clients free) and charge US$14-19 for reminders, branding and templates. Zoho Invoice free: 500 invoices a year. Bumpa (Nigeria) N5,000 and N10,000 a month; Selar takes 4-10% of sales.
- Forms: free answers a month range from 10 (Typeform) to 1,000 (Fillout); Tally and Google Forms are unlimited. Paid ladders US$15-40.
- Africa: average earnings in Ghana about GH₵780 a month (a mean; 86% of work is informal); about GH₵11.8 per US$; the naira is weakening; Paystack Ghana 1.95% per collection (mobile money rate unverified); mobile money is paid by hand each period, so yearly billing helps.
- Not found: Linktree's real prices, Nigerian income figures, card failure rates, verified cedi prices for Spotify / Netflix.

## To build once approved
Invoice and form counters and limits (also in the database), answer limits with the keep-safe rule, custom-styling lock, footer rule per plan, upgrade screens at each limit, plan table in `src/lib/plans.ts` and `plan-limits.ts`, the landing pricing section, Terms section 5. Paystack must be wired and tested before paid plans open.
