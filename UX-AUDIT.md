# Rink · UX audit (phone first, then computer)

_22 Nov 2026. Branch `claude/figma-match`. Nothing was changed in the app; this is only a report._

## How I checked, and what I could not check

**What I did**
- Opened the app at phone size (375 × 812) and computer size and went through: landing, sign up, onboarding, Home, Page editor (Content, Design, a selected card), Links, Link tracking, Insights, Invoices, one invoice, the invoice editor, the page your client sees, Settings.
- Measured every button, link and box on 16 screens (size, text size, sideways overflow).
- Read the code behind each screen and the shared parts (`DashPage`, `DashNav`, `ui.tsx`, forms, editors).

**What I could not check**
- The real dashboard needs a login and Supabase, which this machine does not have. I used the `/demo/*` screens, which use the same components with sample data. Real data (long names, 40 links, a 12-line invoice, a slow connection) may look different.
- No real phone. A real iPhone keyboard, the Safari address bar and Instagram's in-app browser were not tested. Items marked **(verify)** are things I believe are true from the code but did not see break.
- Colour contrast numbers are my own calculations. Please run them through a contrast checker before changing colours.

## The short version

Rink is in good shape for something built in a few weeks. The phone layouts are real phone layouts (tab bar, swipe rows, bottom sheets, a pinned Continue button), nothing scrolls sideways on any screen I measured, and the wording is plain. The "Check your email", Mark as paid and invoice-delete flows are careful and kind.

The problems are not in the big structure. They are in four places:

1. **On a phone, the Design tab hides your page.** You change colours and fonts without seeing the page change. This is the biggest one.
2. **Things are too small to tap and too small to read** on many screens, and the orange button colour is hard to read for some people.
3. **A few risky actions are one tap with no way back** (deleting a short link).
4. **The page editor on a phone spends a third of the screen on bars.**

Then a longer list of smaller things below.

### Top 10 to fix first

| # | What | Where | Effort |
|---|---|---|---|
| 1 | Design tab on a phone has no live preview | Page editor | Medium |
| 2 | Card sheet covers the card you are editing | Page editor | Medium |
| 3 | Deleting a short link has no "are you sure" and no undo | Links | Small |
| 4 | Tap targets under 40px on most screens | Everywhere | Medium |
| 5 | Orange button text is hard to read (about 3.1 : 1) | Everywhere | Small |
| 6 | Text at 10–11px in 178 places | Everywhere | Medium |
| 7 | Editor bars use a third of a phone screen | Page editor | Medium |
| 8 | Settings tabs do not fit on a phone | Settings | Small |
| 9 | No error screen if something breaks | Whole app | Small |
| 10 | "Links" is two screens with two names | Links, Link tracking | Small (words) |

---

## Part 1 · Phone

### P1 — fix these first

**1. The Design tab hides the page on a phone**
- On a phone, Design replaces the page with a long list of settings (Background, Fine-tune colours, Header, Profile picture, Alignment…). The page preview is hidden (`PageEditor.tsx:596`, `mode === "design" && "hidden"`).
- So when someone taps a colour, a font or a corner style, they cannot see what it did. They have to switch back to Content and then back to Design to compare. This is the screen where a creator decides how their page looks, so it is the one that most needs a preview.
- **Fix:** keep a small live preview of the page pinned at the top of Design (about 35% of the screen, scrollable, or a small "phone" card), with the settings scrolling underneath. Or a floating "See my page" button that opens the page as a sheet and closes back to where you were. The preview should update as a colour is tapped.
- Smart has a similar shape (its panel sits above the page, `order-first`), so check the same thing there.

**2. The card editor sheet covers the card you are editing**
- Tap a card and a sheet rises over about two thirds of the screen (seen at 375 × 812). The card you are editing is usually behind it, so typing a new title or picking a new look cannot be seen.
- **Fix:** when a card is selected, scroll the page so that card sits in the strip above the sheet. Let the sheet sit at two heights (half and full), starting at half. Keep the card visible and highlighted.
- **(verify)** I did not check whether the code already scrolls the selected card into view; in the demo the Spotify card was hidden behind the sheet after a tap.

**3. Deleting a short link is one tap with no way back**
- Menu → Delete runs immediately (`deleteLink` in `src/app/dashboard/actions.ts:61`, no confirm). Every place that link was shared (a flyer, a story, a WhatsApp status) is now dead, and the click history goes with it.
- It sits right under Pause in a small menu with 36px rows, so a slip is easy on a phone.
- The rest of the app is more careful: cards have a 6-second Undo, invoices have a proper delete sheet. Short links are the odd one out.
- **Fix:** same as cards. Remove it from the list straight away and show "Link deleted · Undo" for 6 seconds, or open a small "Delete this link? People who open it will see an error" sheet. Say "Pause" is the safer choice.

**4. Tap targets are too small**
Apple asks for 44px, Google for 48px. Rink's own `Button` is already 44px tall (`min-h-11` in `ui.tsx`), but most buttons on the dashboard are hand-made and smaller. From my measurements at 375 wide:

| Screen | What | Size |
|---|---|---|
| Page editor | **Content / Design / Smart** (the main switch of the editor) | 112 × 32 |
| Page editor | View page, Share | 42 × 34, 87 × 33 |
| Home | 7 / 14 / 30 days | 96 × 31 |
| Home | Copy, QR | 59 × 34, 66 × 34 |
| Links | Copy short link icon | 29 × 29 |
| Links | Expiry date, Password chips | 102 × 25 |
| Links | Filters (All, On your page…) | 34 tall |
| Links | Short links / Link tracking tabs | 32 tall |
| Link tracking | Copy buttons beside each bio link | 25 tall |
| Invoices | Invoices / Clients tabs | 32 tall |
| Invoices | Record the payment, Not yet | 31 tall |
| Invoice page | Copy (bank details, MoMo number) | 71 × 28 |
| Invoice page | Copy the invoice link | 27 × 27 |
| Insights | 7d / 30d / 90d | 39 × 24 |
| Sign up | Terms, Privacy Policy links | 15 tall |
| Landing | Edit icons on the demo phone | 21 × 21 |

- **Fix:** a shared rule. Anything you tap on a phone is at least 44 tall (or has an invisible 44px area around it, which the code already does for "Forgot password?"). Small-looking buttons can stay small-looking and still be easy to hit by growing the tap area, not the visible size. Start with the editor's Content / Design / Smart switch and the Copy buttons.

**5. The orange is hard to read**
- White text on the brand orange `#FF5A36` works out to about **3.1 : 1**. The rule for normal-size text is **4.5 : 1**. This is the text on "Create my page", "Get started", "Shorten", "Send", "I have paid this", "Record the payment" and so on, most of it 13–15px semibold. In bright sun on a phone (a real use case in Accra or Lagos) it is harder still.
- The green `#1F9D6B` used for small status text ("Saved", "free right now", Paid, Live) is about **3.4 : 1** on white. Same problem at 11–12px.
- Placeholder text is lighter again (`#A3A198`, `#B5B3AA`, `text-muted/70`), between 2.1 and 2.6 : 1. It is only a hint, but "Paste a long link to shorten it" is also the only label on that box.
- **Fix:** keep the orange for large things (logos, big shapes) but use a slightly deeper orange for button fills (about `#D5391A` reaches 4.5 : 1 with white text; check it), or use dark text on the orange. Use a deeper green for small text. Darken the placeholder a step. These are three colour values in `globals.css`, not a redesign. **This changes the brand, so show it in Figma first.**

**6. Too much text at 10–11px**
- `text-[10px]` appears 32 times and `text-[11px]` 146 times in `src/`. My count of tiny text pieces (under 11.5px) was 39 on Home, 26 on Insights, 24 on Invoices, 17 in the editor, 16 on an invoice. (On the landing page the count of 117 is mostly the sample phone and invoice, which is fine.)
- 11px is fine for a small badge with a short word ("Starter", "Live"). It is not fine for the day labels on a chart, the "Compared with last week" line, or the extra line under a client name.
- **Fix:** 12px as the smallest for anything that carries information. Allow 11px only for one-word badges.

**7. The page editor spends a third of a phone screen on bars**
- Counting down the editor at 375 × 812: top bar (64) + Content / Design / Smart (about 60) + undo and "Add a card" bar (about 76) + bottom tab bar (about 90, including a 24px minimum blank strip under the labels, `DashNav.tsx:144`). The page itself gets about 540px of 812.
- Bars are all useful on their own. Together they leave little room, and the "Add a card" bar floats over the page's own cards.
- **Fixes, from small to larger:**
  - Make the tab bar's bottom padding follow only the phone's real safe area (`env(safe-area-inset-bottom)`), not `max(…, 24px)`. On phones without a home bar this gives back 24px on every screen.
  - Hide the bottom tab bar while a sheet is open or while editing a card.
  - Merge undo/redo into the top bar (they are rarely used and already have a place on computer).
  - Let the top bar and the Content / Design / Smart row scroll away going down and return going up.

### P2 — noticeable, worth doing next

**8. Settings tabs do not fit on a phone.** Account, Plan and billing, Your domain are three icon + word tabs, 110, 154 and 137px wide. "Your domain" is cut off at the screen edge at 375 wide. Shorter labels ("Account", "Plan", "Domain") and no icons would fit all three on screen, and they would not need swiping. (The same swipe row is used well for Links filters, where there are four.)

**9. "Links" is two screens with two names.** The tab bar says **Links**. Inside there are two tabs, **Short links** and **Link tracking**. The first page header says "Short links" and the second page's card says "Link tracking", but the second page's content is called "places" ("Add a place", "3 of 3 places used on Free"), and in the code and handoff it is "bio links". A first-time user cannot tell what "Link tracking" is until they read the card. Suggested words, in plain language: **Short links** and **Where you share** (the handoff already uses "Where you share" for the same idea). Use "place" the same way everywhere.

**10. The Short link "More" menu may be cut off for the last rows (verify).** The list sits in a box with `overflow-hidden` (`LinksList.tsx:165`) and the menu is drawn inside it (`absolute right-0 top-full`). For the last one or two links, the menu probably opens below the box and is clipped or hidden behind the tab bar. Fix by opening it as a bottom sheet on phones (like the card sheet), which also gives it 48px rows.

**11. The Links page asks a lot before the first link.** On a phone, the first screen is an explanation card, then the Shorten box (3 fields + 2 locked chips + a "Starter" badge), then filters, then the list. The explanation card ("Short links: Turn any long link…") could shrink to one line or collapse after the first visit. The two locked options (Expiry date, Password) are shown as buttons that do nothing on Free; a small lock with "Starter" is clear, but make the whole row one tap that explains the plan instead of a disabled button.

**12. Invoice editor on a phone: good bones, three rough edges.**
- Good: the full-screen four-step form, the Preview toggle, "Next: how to pay" in the bar.
- The bottom bar holds "Step 2 of 4", undo, redo, Back and a long "Next: how to pay →" button in 375px; the long label wraps onto two lines. Drop undo/redo from this bar on a phone (the top bar has room), keep "Back" and "Next".
- Each line item is 3 rows (title; qty × price = total; up / down / trash). A creator adding five lines scrolls a lot. A tighter row is possible: title on one line, then qty, price, total together.
- Sticky step tabs plus the top bar plus the bottom bar use a lot of height here too (same story as the page editor).

**13. Landing and sign-up are solid.** The claim box is above the fold at 375 × 812 (about 360px from the top), it checks the name as you type, and it carries the name through to sign-up. Things to improve:
- The hero's cards float over the sample phone (the "Paid this month" and "INV-0012 seen" cards cover the "Book me for shows" card). It reads as lively on a big screen and as clutter on a small one. Consider showing one floating card on a phone.
- The headline, badge and claim box fade in over about a second, so on a slow connection the first screen is blank for a moment. Show the headline immediately and animate only the small things.
- "Free to start / No card needed" is good reassurance; also say **"Takes a minute"** near the button, as sign-up does.

**14. Sign-up and log-in screens are good.** 48px boxes, 16px text (no iPhone zoom), a show/hide password button at 44px, "Open Gmail" after sign-up. Only small things: Terms and Privacy are 15px-high links (see item 4); "At least 8 characters" is a placeholder that disappears once you type, so move it under the box as a hint; if Google is not switched on yet, the Google button errors for real people (handoff says it is still off, so either hide it until it works or keep that in mind for launch).

**15. Onboarding is good.** Top-aligned (so the keyboard does not push things), a pinned Continue bar, "See my page so far". Small things: step 1 shows a spinner but no wording until the check finishes; the "Also free" names are small pills (28px) — make them 40px; "Layout: List · more layouts coming soon" is only on computers, fine.

### P3 — small things

- **Home:** the chart legend and axis labels are 11–12px. The 7 / 14 / 30 days switch is 31px tall.
- **Insights:** the locked 30d / 90d buttons look disabled but are the way to learn about plans. A first tap should explain: "30 days comes with Starter".
- **Insights:** headline sentence ("This week 1,284 people opened your page…") is excellent plain language. Keep it.
- **Invoices Home:** four tiles then a chart before the list. On a phone the list (the thing people open this screen for) starts after about 1,000px. Put a compact summary first and the list second, or collapse the chart.
- **Invoices:** "Totals are in cedis. Also paid in other money: ₦220,000" is helpful but 12px muted; fine.
- **Client invoice page (what your client sees):** very good. Copy buttons are the one thing that is small (item 4). Make "I have paid this" a two-step ("Tell Zuri you paid?") if a tap by mistake would trigger a notification to the owner.
- **Tab bar:** the active tab uses a slightly thicker icon and bold text only. Add a small filled shape or a bar above the icon so the active tab is clear without reading the weight. Notification dot on Invoices is good.
- **Toast** in the page editor sits above the bar and Undo lasts 6 seconds: good. Make sure a screen reader hears it (it has `role="status"`, good).
- **Dev badge:** the round "N" in the corner is the Next.js development badge, not in the product.

---

## Part 2 · Computer

The computer layouts are tidy: a 232px sidebar, a 64px top bar, content up to 1680px wide, cards with the same radius and spacing everywhere. I looked at Links and Home at desktop size and read the code for the rest. I did not find broken layouts. Things to improve:

1. **Very wide screens.** `DashPage` allows 1680px of content (`max-w-[1680px]`). On a large monitor, a row in the Links list is a 1,600px-wide strip with the title at one end and the status at the other, so the eye has a long way to travel. A 1,200–1,280px cap for list screens (Links, Invoices, Clients) reads better. Settings is already narrower (700px).
2. **Hover only.** The "hover" lift on rows and cards is nice, but several things appear only on hover or are tiny icons (QR icon on a link row, the copy icon). Add visible labels or tooltips for icon-only buttons (`title` is set on Log out, not on every icon).
3. **Keyboard.** A focus ring exists (orange outline) and is applied to links, buttons and inputs. Several boxes use `outline-none` and rely on a border colour change (ClaimForm, link boxes); make sure there is always a visible ring. Dialogs (delete invoice, QR, Add card) trap focus? **(verify)** — I did not test Tab and Escape inside them.
4. **Editor on computer** is the strongest screen: the page is the editor, with Content / Design / Smart on the right. The only thing to tighten is the inspector's width and the number of open sections in Design (every section is a card with a preview, which is lovely, but the list is long; consider remembering which sections you opened).
5. **Two bars at the top of the Links screen (tabs + page header)** double up on the same words ("Links" and "Short links" appear within 100px of each other). Rename (see item 9 above).
6. **Sidebar bottom:** "Your page is live", the link, Copy, QR and the user row take about 190px; on a short laptop (700px tall) the menu and this block start to crowd. Make the live card shorter (one row: link + copy icon) below 760px of height.

---

## Part 3 · Flow

### What works

- **One idea per step**: claim a name → account → three onboarding steps → "You're live" → the editor opens with a welcome banner. The claimed name carries through even across devices (saved on the account).
- **Honest empty and waiting states**: "Check your email" with the right inbox button, "Someone says they have paid you → Record the payment / Not yet", "Free short links aren't switched on yet."
- **Plain words** almost everywhere. Examples to copy from: "Waiting to be paid", "Your link can change once every 21 days", "Insights" sentence.
- **Safe by default**: password confirmation to change email, masked email and phone before login, undo for cards, careful invoice deletion.

### Where people will stumble

1. **First 10 minutes after "You're live".** The new user lands in the editor with a few cards, and nothing tells them the next move: **share the link**. Share is in the top bar, but a short "Share your page: copy link · WhatsApp · Instagram bio" step after going live would match the product's purpose ("Get found"). Keep the steps to one card on Home ("3 things to do: add a card, share your link, make an invoice") that ticks itself off.
2. **Where do Smart rules live?** They are the third tab inside Page, and "Link tracking" lives inside Links, and invoices have Clients inside Invoices. That is a sensible tree, but "Smart" is the least self-explanatory word in the app. A line under the tab ("Show different cards to different people") on first open would do.
3. **Free plan limits show up late.** "3 of 3 places used on Free" appears after the limit is reached. Show "1 of 3 used" early, so the limit is never a surprise. Same for rules (1 on Free) and clicks (1,000 a month: show "412 of 1,000" somewhere on Home).
4. **Paid buttons say "Coming soon".** Honest, and good. But a user who taps one and learns nothing further hits a dead end. Add "Tell me when it's ready" (email already known) so the tap is useful to you as well.
5. **Invoice flow is long for a first invoice**: New invoice → pick client (add one) → add lines → set up how to be paid (first time only) → look → Send. It is the best-built flow in the app. Two shortcuts would help the first-timer: (a) a "Use my last invoice" start for repeat clients, (b) a "Skip look" so a creator who wants it sent can finish at step 3. Sending a draft with missing parts shows warnings; keep that.
6. **"I have paid this"** (client side) tells the owner but does nothing to the invoice, which is correct. Say that to the client: "We'll tell Zuri. She'll confirm once it arrives." so the client does not think it is settled.
7. **Dashboard on a phone, the owner's open complaint ("looks broken somewhere").** I could not reproduce a break: no screen scrolls sideways, and the stacked cards are used on Links, Link tracking, Invoices and Settings. The most likely culprits, from what I found, are: (a) the Design tab with no preview (it may feel "broken" because the page vanishes), (b) the Short links menu being cut off at the bottom of the list, (c) the 3rd Settings tab being half off screen, (d) very long names or amounts on real data (not testable here). Ask them which screen it was, or ask for a screenshot; start with (a).
8. **Errors.** There is no `error.tsx` or `global-error.tsx` anywhere in `src/app`, only `not-found.tsx`. If a server call fails when the page loads, the user sees Next.js's default error page, not Rink's. Add one friendly page: "Something went wrong on our side. Try again. Your changes are safe." with a Try again button and a link home. The editor already handles save errors well ("Couldn't reach the server. Check your connection.").
9. **Connection quality.** Users in Africa often have slow or dropping data. The app already waits for typing, saves on its own and warns before leaving with unsaved edits, all good. Two more helps: show **"Offline · changes will save when you're back"** if the phone loses connection while editing, and keep skeleton screens (already there for every tab) honest by also showing a "Taking longer than usual…" line after about 8 seconds.

---

## Part 4 · Suggested order of work

**Week 1 — makes the phone feel right (no redesign)**
1. Live preview on the phone's Design tab.
2. Selected card scrolls above the sheet; sheet opens at half height.
3. Undo for deleting a short link.
4. Tap areas to 44px: editor tabs, Copy buttons, filters, period switches, Terms and Privacy links.
5. Tab bar padding follows the real safe area only.
6. Add `error.tsx`.

**Week 2 — readable and consistent**
7. Contrast: deeper orange for button fills, deeper green for small text, darker placeholders (**Figma first**).
8. Smallest text 12px; 11px only for one-word badges.
9. Settings tabs: shorter words, all three visible.
10. Rename the two Links tabs; use "place" consistently.
11. Short link menu becomes a bottom sheet on phones.

**Week 3 — flow**
12. After "You're live": a "Share your page" step and a three-item "Get started" card on Home.
13. Plan limits visible from the start ("1 of 3").
14. "Tell me when it's ready" on the Coming soon buttons.
15. Shorter invoice bottom bar on phones; tighter line-item rows.
16. 1,280px content cap on list screens on large monitors.

## Appendix · screens checked and measured

| Screen | Sideways scroll | Targets under 40px | Notes |
|---|---|---|---|
| Landing `/` | none | 8 | claim box above the fold |
| `/shorten` | none | 3 | fine |
| Sign up, Log in | none | 3 / 1 | fine |
| Onboarding | none | 3 | fine |
| Home | none | 16 | many small buttons |
| Page editor | none | 5 | Content / Design / Smart is 32px |
| Links | none | 22 | filters, chips, copy icons |
| Link tracking | none | 8 | |
| Insights, one link's Insights | none | 2 / 3 | 7d / 30d / 90d is 24px tall |
| Invoices, Clients | none | 30 / 7 | month bars are fine (200 tall) |
| One invoice | none | 8 | |
| Client's invoice page | none | 2 | Copy buttons 28px |
| Settings | none | 6 | tabs cut off at the edge |

_Figma should be updated for anything that changes how a screen looks (items 1, 2, 5, 7, 8, 12 above). The rest are behaviour and size changes that match the frames already drawn._
