// Clicks every button-like control on every route; probes the page after each click,
// and inside anything that opens (window, sheet, menu), clicks each control again (level 2).
// usage: node explore.js routesFile vpNamesCsv outFile [workers]
const puppeteer = require("puppeteer-core");
const fs = require("fs");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = "http://localhost:3100";
const VP = {
  "fold-closed": [280, 653], se1: [320, 568], "iphone-se": [375, 667], "iphone-14": [390, 844], "iphone-max": [430, 932],
  "se-land": [667, 375], "iphone14-land": [844, 390], "max-land": [932, 430],
  ipad: [768, 1024], "ipad-land": [1024, 768], "laptop-short": [1366, 657], "dell-125": [1536, 730], laptop: [1366, 768], fhd: [1920, 1080],
};
const [routesFile, vpCsv, outFile, workersArg] = process.argv.slice(2);
const routes = process.env.HELPERS_ONLY ? [] : JSON.parse(fs.readFileSync(routesFile, "utf8"));
const vps = process.env.HELPERS_ONLY ? [] : vpCsv.split(",").map((n) => [n, ...VP[n]]);
const sweepSrc = fs.readFileSync(__dirname + "/sweep.js", "utf8");
const probeSrc = sweepSrc.slice(sweepSrc.indexOf("const probe = ") + "const probe = ".length, sweepSrc.indexOf("\n};\n", sweepSrc.indexOf("const probe = ")) + 2);

// in-page helpers, installed on every load
const HELPERS = `
window.__probe = ${probeSrc};
window.__vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; const s = getComputedStyle(el); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0.05; };
window.__label = (el) => ((el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || el.tagName).trim().replace(/\\s+/g, " ").slice(0, 50));
window.__clickables = (scope) => {
  const root = scope ? document.querySelectorAll("[data-x-new]") : [document.body];
  const out = []; const seen = new Set();
  for (const r of root) for (const el of r.querySelectorAll('button, [role=button], [role=tab], [role=menuitem], [role=menuitemradio], [role=radio], [role=switch], [role=checkbox], [role=option], summary, [aria-haspopup], [aria-expanded], input[type=checkbox], input[type=radio], label:has(> input[type=checkbox]), select')) {
    if (seen.has(el) || !__vis(el) || el.disabled || el.getAttribute("aria-disabled") === "true") continue;
    if (el.closest("[data-scroll-hint-pill]")) continue;
    seen.add(el); out.push(el);
  }
  return out;
};
window.__mark = () => { window.__seen = new WeakSet(); document.querySelectorAll("*").forEach((e) => { if (__vis(e)) __seen.add(e); }); document.querySelectorAll("[data-x-new]").forEach((e) => e.removeAttribute("data-x-new")); };
window.__newRoots = () => {
  const roots = [];
  for (const e of document.body.querySelectorAll("*")) {
    if (__seen.has(e) || !__vis(e)) continue;
    let p = e.parentElement, inNew = false; while (p) { if (!__seen.has(p) && __vis(p)) { inNew = true; break; } p = p.parentElement; }
    if (inNew) continue;
    const r = e.getBoundingClientRect(); if (r.width * r.height < 400 && !e.querySelector("button,a,input")) continue;
    if (e.closest("[data-scroll-hint-pill]") || e.matches("[aria-hidden=true]")) continue;
    roots.push(e);
  }
  roots.forEach((e) => e.setAttribute("data-x-new", ""));
  const isOverlay = (e) => { if (e.matches("[role=dialog],[role=menu],[role=listbox],[role=tooltip],dialog") || e.querySelector("[role=dialog],[role=menu],[role=listbox]")) return true; let p = e; while (p && p !== document.body) { const s = getComputedStyle(p); if ((s.position === "fixed" || s.position === "absolute") && (+s.zIndex || 0) >= 10) return true; p = p.parentElement; } return false; };
  return roots.some(isOverlay) ? 2 : roots.length ? 1 : 0;
};
window.__overlayChecks = () => {
  const W = innerWidth, H = innerHeight, out = [];
  const desc = (el) => el.tagName.toLowerCase() + "." + (el.getAttribute("class") || "").split(/\\s+/).slice(0, 3).join(".") + ' "' + __label(el).slice(0, 36) + '"';
  for (const root of document.querySelectorAll("[data-x-new]")) {
    const fixed = (() => { let p = root; while (p && p !== document.documentElement) { const s = getComputedStyle(p).position; if (s === "fixed" || s === "sticky") return true; p = p.parentElement; } return false; })();
    const r = root.getBoundingClientRect();
    if (r.left < -1 || r.right > W + 1) out.push({ t: "overlay-off-x", d: desc(root) + " " + Math.round(r.left) + ".." + Math.round(r.right) + " of " + W });
    if (fixed) {
      // something you need to reach is off the screen with no way to scroll to it
      for (const el of root.querySelectorAll("button, a, input, select, textarea, [role=button]")) {
        if (!__vis(el)) continue; const q = el.getBoundingClientRect();
        if (q.bottom > H + 1 || q.top < -1) {
          let p = el.parentElement, scrolls = false;
          while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 2) { scrolls = true; break; } p = p.parentElement; }
          if (!scrolls) { out.push({ t: "unreachable", d: desc(el) + " y " + Math.round(q.top) + ".." + Math.round(q.bottom) + " of " + H }); break; }
        }
      }
    }
    // a scroll area inside the pop-up whose bottom is below the screen
    for (const el of [root, ...root.querySelectorAll("*")]) {
      const s = getComputedStyle(el); if (!/(auto|scroll)/.test(s.overflowY) || el.scrollHeight <= el.clientHeight + 4 || el.clientHeight < 60) continue;
      const q = el.getBoundingClientRect();
      if (fixed && q.bottom > H + 2 && !el.closest("[data-sheet]")) out.push({ t: "scroller-below-screen", d: desc(el) + " bottom " + Math.round(q.bottom) + " of " + H });
      out.push({ t: "needs-scroll", d: desc(el) + " " + el.clientHeight + "/" + el.scrollHeight + " hint " + (el.dataset.more === "below" ? "yes" : "no") });
      break;
    }
    // button text not centred (text box much closer to one side) / text or icon touching the button edge
    for (const b of root.querySelectorAll("button, a[class*=rounded], [role=button]")) {
      if (!__vis(b)) continue; const s = getComputedStyle(b); if (s.backgroundColor === "rgba(0, 0, 0, 0)" && s.borderTopWidth === "0px") continue;
      const br = b.getBoundingClientRect(); if (br.width < 30 || br.height < 20) continue;
      const kids = [...b.querySelectorAll("*")].filter((k) => __vis(k) && (k.children.length === 0)); if (!kids.length) continue;
      let L = 1e9, R = -1e9, T = 1e9, B = -1e9; for (const k of kids) { const q = k.getBoundingClientRect(); L = Math.min(L, q.left); R = Math.max(R, q.right); T = Math.min(T, q.top); B = Math.max(B, q.bottom); }
      const top = T - br.top, bottom = br.bottom - B, left = L - br.left, right = br.right - R;
      if (br.height < 80 && Math.abs(top - bottom) > 6) out.push({ t: "not-v-centred", d: desc(b) + " top " + Math.round(top) + " bottom " + Math.round(bottom) });
      if (Math.min(left, right) < 3 && br.width > 40) out.push({ t: "touches-edge", d: desc(b) + " left " + Math.round(left) + " right " + Math.round(right) });
    }
  }
  return out.slice(0, 12);
};
`;

if (process.env.HELPERS_ONLY) { module.exports = HELPERS; return; }
const norm = (l) => l.replace(/\b(for|of) .*/i, "$1 X").replace(/\d+/g, "N");
const SKIP = /^(log out|sign out|delete account|close|cancel|✕|×|more below)$/i;
const sleep = (ms) => new Promise((x) => setTimeout(x, ms));
const slug = (x) => x.replace(/\W+/g, "_").slice(0, 28);

(async () => {
  const results = [];
  const already = new Set(process.env.RESUME ? JSON.parse(fs.readFileSync(process.env.RESUME, "utf8")).map((x) => x.vp + " " + x.route) : []);
  const queue = []; for (const v of vps) for (const r of routes) if (!already.has(v[0] + " " + r)) queue.push([v, r]);
  const globalDone = new Map();
  let qi = 0, done = 0;
  const shotDir = __dirname + "/shots"; fs.mkdirSync(shotDir, { recursive: true });

  const worker = async () => {
    // one browser each, so the tab is always in front (background tabs skip animations, leaving content invisible)
    let browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
    let page = (await browser.pages())[0] ?? await browser.newPage();
    const fresh = async () => { try { await browser.close(); } catch {} browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] }); page = (await browser.pages())[0] ?? await browser.newPage(); await setup(page); };
    const setup = async (p) => { await p.setCookie({ name: "rink_consent", value: "essential", url: BASE }); await p.evaluateOnNewDocument(HELPERS); p.on("dialog", (d) => d.dismiss().catch(() => {})); };
    await setup(page);
    while (qi < queue.length) {
      const [[vn, w, h], route] = queue[qi++];
      const gd = globalDone.get(vn) ?? new Set(); globalDone.set(vn, gd);
      const t0 = Date.now(); let clicks = 0;
      const rec = (state, issues, extra) => { results.push({ vp: vn, w, h, route, state, issues, ...extra }); };
      const load = async () => { await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 }); await sleep(900); };
      // is anything that opened still on screen?
      const stillOpen = () => page.evaluate(() => [...document.querySelectorAll("[data-x-new]")].some((e) => e.isConnected && __vis(e)));
      const closeIt = async () => { await page.keyboard.press("Escape"); await sleep(380); return !(await stillOpen()); };
      const clickNth = (i, lab) => page.evaluate((occ, lab) => { const el = __clickables(false).filter((c) => __label(c) === lab)[occ]; if (!el) return false; __mark(); el.scrollIntoView({ block: "center" }); el.click(); return true; }, i, lab);
      const check = async (state, n, file) => {
        const issues = [...(await page.evaluate(() => __probe())), ...(n ? await page.evaluate(() => __overlayChecks()) : [])];
        const keep = issues.filter((x) => !/^(small-target|overlap)$/.test(x.t));
        let shot;
        if (keep.length) { shot = `${shotDir}/${vn}_${slug(route)}_${file}.png`; await page.screenshot({ path: shot }).catch(() => {}); }
        rec(state, issues, { shot, opened: n });
      };
      try {
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: w < 900, hasTouch: w < 1100 });
        await load();
        const startUrl = page.url();
        let labels = await page.evaluate(() => __clickables(false).map(__label));
        if (!labels.length) { await sleep(1500); await load(); labels = await page.evaluate(() => __clickables(false).map(__label)); }
        if (process.env.DEBUG) console.error("labels", page.url(), labels.length, JSON.stringify(await page.evaluate(() => ({ W: innerWidth, H: innerHeight, b: document.querySelectorAll("button").length, vis: [...document.querySelectorAll("button")].filter(__vis).length, txt: document.body.innerText.slice(0, 80) }))));
        const occOf = (i) => labels.slice(0, i).filter((l) => l === labels[i]).length;
        await check("(page)", 0, "page");
        const doneHere = new Set();
        let dirty = false;
        for (let i = 0; i < labels.length && i < 80; i++) {
          if (Date.now() - t0 > +(process.env.LIMIT || 300000)) { rec("(time-limit)", [{ t: "time-limit", d: `stopped at ${i}/${labels.length}` }]); break; }
          const lab = labels[i]; const key = norm(lab);
          if (SKIP.test(lab) || doneHere.has(key) || gd.has(key)) continue;
          doneHere.add(key);
          if (dirty) { await load(); dirty = false; }
          if (!(await clickNth(occOf(i), lab))) { rec(lab, [{ t: "click-missing", d: lab }]); dirty = true; continue; }
          clicks++;
          await sleep(500);
          if (page.url() !== startUrl) { dirty = true; continue; }
          const n = await page.evaluate(() => __newRoots());
          await check(lab, n, slug(key));
          if (n < 2) continue; // nothing opened (a toggle, a tab): keep going on the same page
          if (process.env.SHALLOW) { gd.add(key); if (!(await closeIt()) || page.url() !== startUrl) dirty = true; continue; }
          gd.add(key);
          const inner = await page.evaluate(() => __clickables(true).map(__label));
          const innerDone = new Set();
          for (let j = 0; j < inner.length && j < 16; j++) {
            const il = inner[j]; const ik = norm(il);
            if (SKIP.test(il) || innerDone.has(ik) || /^make the panel/i.test(il)) continue;
            innerDone.add(ik);
            // back to "just opened": close it and open it again (reload if it won't close)
            if (j > 0 || innerDone.size > 1) {
              if (!(await closeIt()) || page.url() !== startUrl) await load();
              if (!(await clickNth(occOf(i), lab))) { await load(); if (!(await clickNth(occOf(i), lab))) break; }
              await sleep(500);
              await page.evaluate(() => __newRoots());
            }
            const clicked = await page.evaluate((il) => { const el = __clickables(true).find((c) => __label(c) === il); if (!el) return false; __mark(); el.scrollIntoView({ block: "center" }); el.click(); return true; }, il);
            if (!clicked) continue;
            clicks++;
            await sleep(550);
            if (page.url() !== startUrl) { await load(); continue; }
            await page.evaluate(() => { __newRoots(); document.querySelectorAll("[role=dialog],[role=menu],[role=listbox]").forEach((e) => { if (__vis(e)) e.setAttribute("data-x-new", ""); }); });
            await check(lab + " > " + il, 1, slug(key) + "__" + slug(ik));
          }
          if (!(await closeIt()) || page.url() !== startUrl) dirty = true;
        }
      } catch (e) {
        rec("(load)", [{ t: "load-error", d: String(e.message).slice(0, 120) }]);
        try { await fresh(); } catch (err) { console.error('relaunch failed', String(err).slice(0, 80)); }
      }
      console.error(`${++done}/${queue.length} ${vn} ${route} ${Math.round((Date.now() - t0) / 1000)}s ${clicks} clicks`);
      if (done % 5 === 0) fs.writeFileSync(outFile, JSON.stringify(results));
    }
    await browser.close();
  };
  await Promise.all(Array.from({ length: +(workersArg || 6) }, worker));
  fs.writeFileSync(outFile, JSON.stringify(results));
  console.error("finished", done);
})();
