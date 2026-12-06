# Screen-size testers

Two headless-Chrome testers for the local `/demo/*` pages (they need `npm run dev` on port 3100 and Google Chrome installed).

- `sweep.js`: opens every page in `routes.json` at 27 screen sizes (280px fold phone to 2560px, portrait and landscape) and reports: page wider than the screen, things off the screen, cut text, overlapping or tiny tap targets, button text not centred or touching the edge, buttons side by side with different heights.
  `node scripts/screen-test/sweep.js [sizes,comma,separated] out.json`
- `explore.js`: on every page, clicks every button, tab, toggle and ⋯ menu. When a window, sheet or menu opens it checks it (off the screen, can't scroll to a button, scroll area below the screen, no "More below" hint) and then clicks each button inside it too.
  `node scripts/screen-test/explore.js scripts/screen-test/routes.json se1,iphone-max,se-land,laptop-short out.json 6`
  Sizes: fold-closed, se1, iphone-se, iphone-14, iphone-max, se-land, iphone14-land, max-land, ipad, ipad-land, laptop-short (1366×657), dell-125 (1536×730), laptop, fhd.
  `RESUME=old.json` skips page+size pairs already in that file. `SHALLOW=1` skips the buttons inside windows; `LIMIT=ms` caps the time per page (default 5 minutes).

Screenshots of anything flagged go to `scripts/screen-test/shots/` (not committed). Each worker runs its own Chrome: a background tab never runs the fade-in animations, so its page looks empty.
