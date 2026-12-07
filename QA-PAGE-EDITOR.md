# QA plan · Page editor and public page (link in bio)

Link in bio is the main thing Rink sells, so this is the most important area. It covers building a page (cards, themes, fonts, colours, background, header), the phone editor, Smart rules, and the public page people open.

**Who we test for:** creators and small businesses in Africa. Many are on cheap Android phones, slow or patchy networks, small screens, large text, and are not high-end tech users. Plain words and forgiving screens matter more than power features.

**Where to test (no Supabase keys locally, so no real saving):**
- `/demo/dash/editor` (the editor, sample data; saving says it is a demo), `/demo/dash/page` (Page tab), `/zuribloom` (the public sample page), `/demo/dash` (Home).
- Also read the source: `src/components/editor/*`, `src/components/public/*`, `src/components/smart/SmartEditor.tsx`, `src/lib/blocks.ts`, `src/lib/smart.ts`, `editor-actions.ts`. Server rules (limits, link checks) can only be judged from the code.

**Severity:** S1 data loss, broken page, or cannot continue · S2 wrong or confusing result most people hit · S3 problem for some people · S4 polish, wording.

## Areas and scenarios

**A. First page (first time).** Empty page; what is the first thing a person understands to do? Add a link by pasting; add by the plus; name and bio; avatar; what a brand-new page looks like to a visitor; the "your page is live" moment.

**B. Cards.** Every kind in `ADDABLE`: link, heading, note, now, countdown, WhatsApp, tip, map, video, music, photo, form. For each: empty, minimal valid, wrong input, very long input, emoji, a pasted link with and without `https://`, a blocked address, unfinished (stays off the live page). Edit, rename, delete (is there an undo?), hide/show, duplicate, reorder by drag and by keys, many cards (limits and the message when reached), Free vs paid limits explained in plain words.

**C. Look.** Themes, fonts, button style, colours, background (colour, picture, gradient), header layout, card pictures. Contrast of text on every theme and on a user-picked colour; a very light and a very dark custom colour; font loading (a flash of other text, or missing fonts on slow networks).

**D. Phone editor.** One screen with the dock and bottom sheets: open, drag to resize, close, keyboard covering inputs, rotate, back button behaviour, scrolling inside sheets, tiny screens (320 px), large text (150–200%).

**E. Smart rules.** What they are in words a non-technical person gets; making a rule (time, device, country, new vs returning); "Preview as"; conflicting rules; rule cap per plan and its message; what a visitor sees; does it ever hide everything.

**F. Saving and safety.** Autosave or Save? Is it obvious? Leaving with unsaved changes; undo/redo; two tabs; offline; slow network; double taps; session expiry mid-edit; what happens to a half-typed card.

**G. Public page.** Loads fast on a slow phone; cards open the right thing; tap tracking does not block the tap; share, copy link, QR; countdown correctness and time zone; WhatsApp link format (local numbers like 0241234567, +233, spaces); map; video and music embeds; photo cards (size, alt text); form card opens the form; unpublished/not found/paused states; the preview image when the link is shared (OG); very long names; right-to-left and non-Latin text; text-only fallback.

**H. Access.** Keyboard only, focus order and focus return when windows close, screen-reader names for every control, drag has a non-drag alternative, 44 px touch targets, 150–200% text, colour contrast, motion.

**I. Wording.** Plain language for non-technical readers; no jargon (no "block", "slug", "embed", "payload"); consistent names; error messages say what to do next. Remember QR codes and short links are optional extras, not the headline.

**J. Cross-cutting.** 320 / 375 / 768 / 1024 / 1440 widths; dark mode keeps the site light; console errors; the editor and the public page match for the same data.

## Testers (15)

Each tester gets a persona, a device, and a focus; all also report anything else they trip over.

1. **Ama**, 52, market trader, first time ever, cheap Android 360 px, slow 3G. Focus A, F.
2. **Kwame**, 24, musician, iPhone SE. Focus B (music, video, countdown), G.
3. **Chidi**, 35, shop owner in Lagos, phone numbers typed in local formats. Focus B (WhatsApp, map, tip), G.
4. **Mama Esi**, 61, needs very large text (200%), reading glasses, afraid of breaking things. Focus H, I, D.
5. **Fatima**, 29, keyboard only and screen reader. Focus H.
6. **Yaw**, 19, student, loves design. Focus C.
7. **Efua**, 41, photographer, big photos, avatars, cards with pictures. Focus B (photo), C.
8. **Tunde**, 33, coach, wants to show different things to different people. Focus E.
9. **Zainab**, 27, desktop power user, many cards. Focus B (reorder, limits), F (undo/redo).
10. **Kofi**, 45, runs events, dates and times, notes and headings, time zones. Focus B (countdown, note, heading), G.
11. **Ngozi**, 38, small business with a form and invoices. Focus B (form card), G, I.
12. **Samuel**, 22, patchy 2G and data saver, interrupted connection, double taps. Focus F, G performance.
13. **Aisha**, 31, tries to break it: long text, emoji, Arabic, script tags, bad links. Focus B, G, J.
14. **Visitor (Esther)**, 36, only ever opens pages people send her on WhatsApp, various phones. Focus G, share, OG.
15. **Tablet and desktop-small**, 768 / landscape / 1024, resizing across breakpoints. Focus D, J.

## Exit rule

No S1 or S2 open. Every S3 either fixed or written down with a reason. Wording checked by someone who is not a tech person.

## Results

Round 1 (7 December 2026): 13 of 15 testers reported. The browser pane has a tab cap, so most could only read the code; **nothing here was seen live yet**. Kwame (music/video/countdown) and Yaw (look and contrast) stopped on a usage limit and must be re-run. Live runs should go 3 at a time.

Fixed after round 1:
- WhatsApp numbers written the local way (0801…, 0241…) made a dead link on the public page. They now use the owner's country code (saved from their account when the number is typed) and the hint says "the way you dial it".
- Ctrl/Cmd+Z inside a text box undid the whole page edit; it now undoes the typing.
- Smart rules can no longer leave a visitor with an empty page (if every card would be hidden, all show).
- A closed, draft or past-day form card said "Open the form"; it now says "Not taking answers now".
- A finished countdown said "Live now" for ever; after a day it says "Ended".
- A failed save: the message is plain ("Not saved. Check your internet, then try again."), wraps on a phone, and leaving the page warns.
- A photo the browser cannot open left the crop window stuck; it now says so.
- Server now also caps address, message, text and phone length. "Block" wording is now "card" in rules and errors.

Open (decisions or bigger work):
- No "device" (phone or computer) Smart rule; "Preview as" has no device option.
- Save failures are not retried, and saves can arrive out of order on slow networks (needs a save queue).
- Session ending mid-edit sends the person to login and loses what is waiting.
- Public page: no image resizing or lazy loading, one Google favicon request per link card, not cached.
- Photo cards and the avatar have no alt text field.
- Keyboard: the card list's drag handle does nothing with Enter; moves are not announced.
- iPhone keyboard can cover bottom-sheet inputs; landscape phones leave a tiny preview; 768–1023 uses the phone layout.
- Countdown: time zone not shown, date cannot be cleared, past dates not warned about.
- Links inside notes are not clickable. WhatsApp, map and tip taps are not counted in Insights.
- No card limit exists on any plan (check if Free should have one).

## Round 2 fixes (not yet checked in a browser)
Device Smart rule; saves retry in order and a lapsed session says so; photo alt text; lazy images; keyboard reorder on the grip; countdown time-zone note and clearable date; web addresses in notes are links; WhatsApp, map and tip taps counted (own short link); phone panel lifts above the keyboard.
Still open: landscape phone preview is small; tablets (768–1023) use the phone layout; card limit for Free (owner will decide).
