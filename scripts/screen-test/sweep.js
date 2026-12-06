const puppeteer = require("puppeteer-core");
const fs = require("fs");
const BASE = "http://localhost:3100";
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const VIEWPORTS = [
  [280,653,"fold-closed"],[320,568,"se1"],[360,640,"android-s"],[375,667,"iphone-se"],[390,844,"iphone-14"],[393,852,"iphone-15"],[414,896,"iphone-plus"],[430,932,"iphone-max"],
  [568,320,"se1-land"],[667,375,"se-land"],[740,360,"android-land"],[844,390,"iphone14-land"],[932,430,"max-land"],
  [600,960,"small-tablet"],[744,1133,"ipad-mini"],[768,1024,"ipad"],[820,1180,"ipad-air"],[1024,1366,"ipad-pro-p"],
  [1024,768,"ipad-land"],[1180,820,"ipad-air-land"],[1366,1024,"ipad-pro-land"],
  [1280,720,"laptop-s"],[1366,768,"laptop"],[1440,900,"mac"],[1536,864,"win-laptop"],[1920,1080,"fhd"],[2560,1440,"qhd"],
];
const only = process.argv[2] ? process.argv[2].split(",") : null;
const routes = JSON.parse(fs.readFileSync(__dirname + "/routes.json","utf8"));

const probe = () => {
  const W = window.innerWidth, H = window.innerHeight;
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0"; };
  const desc = (el) => { let s = el.tagName.toLowerCase(); if (el.id) s += "#" + el.id; const c = (el.getAttribute("class")||"").split(/\s+/).filter(Boolean).slice(0,3).join("."); if (c) s += "." + c; const t = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g," ").slice(0,40); return s + (t ? ` "${t}"` : ""); };
  const clipped = (el) => { // is el inside an ancestor that clips/scrolls horizontally?
    let p = el.parentElement;
    while (p && p !== document.body) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) { const r = p.getBoundingClientRect(); if (r.right <= W + 1 && r.left >= -1) return true; } p = p.parentElement; }
    return false;
  };
  const fixedAncestor = (el) => { let p = el; while (p && p !== document.documentElement) { if (getComputedStyle(p).position === "fixed") return true; p = p.parentElement; } return false; };
  const de = document.documentElement;
  if (de.scrollWidth > W + 1) out.push({ t: "page-overflow-x", d: `scrollWidth ${de.scrollWidth} > ${W}` });
  const all = [...document.body.querySelectorAll("*")].filter(vis);
  let n = 0;
  for (const el of all) {
    if (n > 8) break;
    const r = el.getBoundingClientRect();
    if ((r.right > W + 1 || r.left < -1) && !clipped(el) && !el.closest("[aria-hidden=true]") && el.tagName !== "HTML" && getComputedStyle(el).position !== "absolute" || ((r.right > W + 1 || r.left < -1) && getComputedStyle(el).position === "absolute" && !clipped(el) && !el.closest("[aria-hidden=true]"))) {
      // skip big decorative containers: only report if it has text or is interactive/img
      const interesting = /^(A|BUTTON|INPUT|SELECT|TEXTAREA|IMG|SVG|P|H1|H2|H3|H4|SPAN|LABEL|LI)$/i.test(el.tagName);
      if (interesting) { out.push({ t: "off-screen", d: `${desc(el)} left ${Math.round(r.left)} right ${Math.round(r.right)} of ${W}` }); n++; }
    }
  }
  // text cut without ellipsis
  n = 0;
  for (const el of all) {
    if (n > 5) break;
    const s = getComputedStyle(el);
    if (el.children.length === 0 && el.textContent.trim() && el.clientWidth > 2 && el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(s.overflowX) && s.textOverflow !== "ellipsis" && s.whiteSpace !== "normal" && !el.closest("[aria-hidden=true]")) { out.push({ t: "text-cut", d: `${desc(el)} ${el.scrollWidth}>${el.clientWidth}` }); n++; }
  }
  // overlapping interactive elements
  const inter = all.filter((e) => /^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || e.getAttribute("role") === "button" || e.getAttribute("role") === "tab").filter((e) => !(e.tagName==="INPUT" && e.type==="hidden"));
  n = 0;
  for (let i = 0; i < inter.length && n < 6; i++) for (let j = i + 1; j < inter.length && n < 6; j++) {
    const a = inter[i], b = inter[j]; if (a.contains(b) || b.contains(a)) continue;
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    if (w > 4 && h > 4) {
      // the invisible full-screen "close" scrims and stacked fixed layers are expected
      if (ra.width >= W - 2 && ra.height >= H - 2 || rb.width >= W - 2 && rb.height >= H - 2) continue;
      if (a.closest("[role=dialog],[aria-modal]") !== b.closest("[role=dialog],[aria-modal]")) continue;
      if (fixedAncestor(a) !== fixedAncestor(b)) continue;
      out.push({ t: "overlap", d: `${desc(a)} x ${desc(b)} (${Math.round(w)}x${Math.round(h)})` }); n++;
    }
  }
  // tiny tap targets on touch sizes
  if (W <= 1024) {
    n = 0;
    for (const e of inter) { if (n > 4) break; const r = e.getBoundingClientRect(); if ((r.width < 28 || r.height < 28) && e.tagName !== "INPUT" && !e.closest("[aria-hidden=true]") && (e.textContent.trim() || e.getAttribute("aria-label")) && !(e.tagName==="A" && getComputedStyle(e).display==="inline")) { out.push({ t: "small-target", d: `${desc(e)} ${Math.round(r.width)}x${Math.round(r.height)}` }); n++; } }
  }
  // text touching the screen edge
  n = 0;
  for (const el of all) { if (n > 4) break; if (el.children.length === 0 && el.textContent.trim().length > 1 && !fixedAncestor(el)) { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); if (r.height > 6 && (r.left < 6 || r.right > W - 6) && r.left > -1 && r.right < W + 1 && s.textAlign !== "center" && !el.closest("img,svg,[aria-hidden=true]")) { const bg = (function f(x){while(x){const c=getComputedStyle(x).backgroundColor; if(c!=="rgba(0, 0, 0, 0)"&&c!=="transparent") return c; x=x.parentElement;} return ""})(el); out.push({ t: "text-at-edge", d: `${desc(el)} left ${Math.round(r.left)} right ${Math.round(W - r.right)}` }); n++; } } }
  // buttons: text centred top-to-bottom, nothing touching the edges, neighbours in a row the same height
  n = 0;
  const btns = all.filter((e) => (e.tagName === "BUTTON" || (e.tagName === "A" && /rounded/.test(e.getAttribute("class") || "")) || e.getAttribute("role") === "button") && !e.closest("[aria-hidden=true]"));
  for (const b of btns) {
    if (n > 8) break;
    const s = getComputedStyle(b);
    const framed = !(s.backgroundColor === "rgba(0, 0, 0, 0)" && s.borderTopWidth === "0px");
    if (!framed) continue;
    const br = b.getBoundingClientRect(); if (br.width < 30 || br.height < 20 || br.height > 90) continue;
    const kids = [...b.querySelectorAll("*")].filter((k) => k.children.length === 0 && k.getBoundingClientRect().width > 0 && getComputedStyle(k).visibility !== "hidden");
    let L = 1e9, R = -1e9, T = 1e9, B = -1e9;
    // text nodes directly inside the button count too
    const rng = document.createRange();
    for (const node of b.childNodes) if (node.nodeType === 3 && node.textContent.trim()) { rng.selectNodeContents(node); const q = rng.getBoundingClientRect(); L = Math.min(L, q.left); R = Math.max(R, q.right); T = Math.min(T, q.top); B = Math.max(B, q.bottom); }
    for (const k of kids) { const q = k.getBoundingClientRect(); if (q.width * q.height === 0) continue; L = Math.min(L, q.left); R = Math.max(R, q.right); T = Math.min(T, q.top); B = Math.max(B, q.bottom); }
    if (L > 1e8) continue;
    const top = T - br.top, bottom = br.bottom - B, left = L - br.left, right = br.right - R;
    if (Math.abs(top - bottom) > 6) { out.push({ t: "not-v-centred", d: `${desc(b)} top ${Math.round(top)} bottom ${Math.round(bottom)}` }); n++; }
    else if (br.width > 40 && Math.min(left, right) < 4 && s.overflow !== "hidden") { out.push({ t: "touches-edge", d: `${desc(b)} left ${Math.round(left)} right ${Math.round(right)}` }); n++; }
  }
  // side-by-side framed buttons/pills in one row with different heights
  n = 0;
  const rows = new Map();
  for (const b of btns) { const s = getComputedStyle(b); if (s.backgroundColor === "rgba(0, 0, 0, 0)" && s.borderTopWidth === "0px") continue; const p = b.parentElement; if (!p || getComputedStyle(p).display.indexOf("flex") < 0 || getComputedStyle(p).flexDirection !== "row") continue; if (!rows.has(p)) rows.set(p, []); rows.get(p).push(b); }
  for (const [p, list] of rows) {
    if (n > 4) break;
    const sibs = [...p.children].filter((c) => { const s = getComputedStyle(c); return !(s.backgroundColor === "rgba(0, 0, 0, 0)" && s.borderTopWidth === "0px") && c.getBoundingClientRect().height > 18 && /rounded/.test(c.getAttribute("class") || "") && c.textContent.trim().length > 1 && c.getAttribute("role") !== "switch" && !c.hasAttribute("aria-checked"); });
    if (sibs.length < 2) continue;
    const hs = sibs.map((c) => Math.round(c.getBoundingClientRect().height));
    if (Math.max(...hs) - Math.min(...hs) > 4) { out.push({ t: "row-heights-differ", d: sibs.map((c) => `${desc(c).slice(0, 50)}=${Math.round(c.getBoundingClientRect().height)}`).join(" | ") }); n++; }
  }
  return out;
};


(async () => {
  const results = [];
  const vps = VIEWPORTS.filter((v) => !only || only.includes(v[2]));
  const queue = [];
  for (const v of vps) for (const r of routes) queue.push([v, r]);
  let idx = 0, done = 0;
  const worker = async () => {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: "new", args: ["--no-sandbox"] });
    const page = (await browser.pages())[0] ?? await browser.newPage();
    await page.setCookie({ name: "rink_consent", value: "essential", url: BASE });
    while (idx < queue.length) {
      const [v, r] = queue[idx++];
      try {
        await page.setViewport({ width: v[0], height: v[1], deviceScaleFactor: 1, isMobile: v[0] < 900, hasTouch: v[0] < 1100 });
        await page.goto(BASE + r, { waitUntil: "networkidle2", timeout: 45000 });
        await new Promise((x) => setTimeout(x, 400));
        const issues = await page.evaluate(probe);
        results.push({ vp: v[2], w: v[0], h: v[1], route: r, issues });
      } catch (e) { results.push({ vp: v[2], w: v[0], h: v[1], route: r, issues: [{ t: "load-error", d: String(e.message).slice(0, 100) }] }); }
      if (++done % 50 === 0) console.error(`${done}/${queue.length}`);
    }
    await browser.close();
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  fs.writeFileSync(process.argv[3] || "out.json", JSON.stringify(results));
  console.error("finished", results.length);
})();
