import type { BlockRow } from "@/lib/types";

/** Smart page: "if the visitor is X, then show Y". Pure functions, safe on server and client. */
export type Cond =
  | { t: "source"; v: string }
  | { t: "country"; v: string }
  | { t: "before"; v: string }
  | { t: "after"; v: string }
  | { t: "returning"; v: "yes" | "no" }
  | { t: "device"; v: "phone" | "computer" };

/**
 * How a Smart message looks (Figma "Smart message · looks"). Every part is
 * optional: unset follows the page's own theme, so it never looks out of place.
 */
export interface MsgStyle {
  /** soft: a tint of the accent (default) · solid: the accent · outline · dark · plain: just the words */
  look?: "soft" | "solid" | "outline" | "dark" | "plain";
  size?: "s" | "m" | "l";
  align?: "left" | "centre";
  /** own colours, "#rrggbb" */
  bg?: string;
  fg?: string;
  /** a font key from FONTS, empty for the theme's */
  font?: string;
}

const LOOKS_OK = ["soft", "solid", "outline", "dark", "plain"];
const HEX = /^#[0-9a-f]{3,8}$/i;
/** Keeps only values we know how to draw. */
export function cleanMsgStyle(s: unknown, fonts: readonly string[]): MsgStyle | undefined {
  if (!s || typeof s !== "object") return undefined;
  const x = s as Record<string, unknown>;
  const out: MsgStyle = {};
  if (typeof x.look === "string" && LOOKS_OK.includes(x.look)) out.look = x.look as MsgStyle["look"];
  if (x.size === "s" || x.size === "m" || x.size === "l") out.size = x.size;
  if (x.align === "left" || x.align === "centre") out.align = x.align;
  if (typeof x.bg === "string" && HEX.test(x.bg)) out.bg = x.bg;
  if (typeof x.fg === "string" && HEX.test(x.fg)) out.fg = x.fg;
  if (typeof x.font === "string" && fonts.includes(x.font)) out.font = x.font;
  return Object.keys(out).length ? out : undefined;
}

export type Action =
  | { t: "greeting"; v: string; s?: MsgStyle }
  | { t: "pin"; v: string }
  | { t: "hide"; v: string };

export interface SmartRule { id: string; enabled: boolean; when: Cond[]; then: Action[]; /** set by the plan: this rule is over the plan's limit after a downgrade, so it is off until the plan allows it again */ paused_by_plan?: boolean }

export interface Visitor { source: string | null; country: string | null; returning: boolean; now: number; /** the kind of device, from the browser name; unknown counts as a computer */ device?: "phone" | "computer" | null }

export const SOURCES = ["TikTok", "Instagram", "YouTube", "X", "Facebook", "WhatsApp", "LinkedIn", "Snapchat", "Telegram", "Google"];

/** The limits a rule set has. The editor and the server both use these, so they always agree. */
export const MAX_RULES = 20;
export const MAX_CONDS = 5;
export const MAX_ACTIONS = 6;
export const MAX_GREETING = 140;

/** Paid plans can't be bought yet (see BillingPlans). Flip this when they open. */
export const PAID_PLANS_OPEN = false;

/** The ones we know best come first (they stay where they were), then the rest of Africa, A to Z. */
const FIRST: [string, string][] = [
  ["NG", "Nigeria"], ["GH", "Ghana"], ["KE", "Kenya"], ["ZA", "South Africa"], ["UG", "Uganda"], ["TZ", "Tanzania"],
  ["RW", "Rwanda"], ["SN", "Senegal"], ["CI", "Côte d'Ivoire"], ["CM", "Cameroon"], ["EG", "Egypt"], ["ET", "Ethiopia"],
  ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"], ["DE", "Germany"], ["FR", "France"], ["AE", "United Arab Emirates"],
  ["IN", "India"], ["BR", "Brazil"],
];
const MORE_AFRICA: [string, string][] = ([
  ["DZ", "Algeria"], ["AO", "Angola"], ["BJ", "Benin"], ["BW", "Botswana"], ["BF", "Burkina Faso"], ["BI", "Burundi"],
  ["CV", "Cape Verde"], ["CF", "Central African Republic"], ["TD", "Chad"], ["KM", "Comoros"], ["CG", "Congo"],
  ["CD", "Congo (DR)"], ["DJ", "Djibouti"], ["GQ", "Equatorial Guinea"], ["ER", "Eritrea"], ["SZ", "Eswatini"],
  ["GA", "Gabon"], ["GM", "Gambia"], ["GN", "Guinea"], ["GW", "Guinea-Bissau"], ["LS", "Lesotho"], ["LR", "Liberia"],
  ["LY", "Libya"], ["MG", "Madagascar"], ["MW", "Malawi"], ["ML", "Mali"], ["MR", "Mauritania"], ["MU", "Mauritius"],
  ["MA", "Morocco"], ["MZ", "Mozambique"], ["NA", "Namibia"], ["NE", "Niger"], ["ST", "São Tomé and Príncipe"],
  ["SC", "Seychelles"], ["SL", "Sierra Leone"], ["SO", "Somalia"], ["SS", "South Sudan"], ["SD", "Sudan"],
  ["TG", "Togo"], ["TN", "Tunisia"], ["ZM", "Zambia"], ["ZW", "Zimbabwe"],
] as [string, string][]).sort((x, y) => x[1].localeCompare(y[1], "en"));
export const COUNTRIES: [string, string][] = [...FIRST, ...MORE_AFRICA];

export const countryLabel = (code: string) => COUNTRIES.find(([c]) => c === code)?.[1] ?? code;

const matches = (c: Cond, v: Visitor) => {
  switch (c.t) {
    case "source": return !!v.source && v.source.toLowerCase() === c.v.toLowerCase();
    case "country": return !!v.country && v.country.toUpperCase() === c.v.toUpperCase();
    case "before": { const t = new Date(c.v).getTime(); return !Number.isNaN(t) && v.now < t; }
    case "after": { const t = new Date(c.v).getTime(); return !Number.isNaN(t) && v.now >= t; }
    case "returning": return c.v === "yes" ? v.returning : !v.returning;
    case "device": return (v.device ?? "computer") === c.v;
  }
};

/** How many rules the plan has switched off (kept safe, not deleted). */
export const pausedCount = (rules: SmartRule[] | null | undefined): number => (rules ?? []).filter((r) => r.paused_by_plan).length;
/** The calm line for an owner whose rules are paused by their plan. One place so Smart, Home and the email in docs/smart-rules-pause-notice.md agree. */
export const pausedNotice = (n: number): string =>
  n === 1 ? "Your Smart rule is paused. It is safe, and comes back when you move to Pro." : `Your ${n} Smart rules are paused. They are safe, and come back when you move to Pro.`;

export const ruleMatches = (r: SmartRule, v: Visitor) => r.enabled && !r.paused_by_plan && r.when.every((c) => matches(c, v));

/** Applies every matching rule: pins go to the top, hidden blocks disappear, the first greeting wins. */
export function applyRules(rules: SmartRule[] | undefined, v: Visitor, blocks: BlockRow[]): { greeting?: string; greetingStyle?: MsgStyle; blocks: BlockRow[]; matched: number; /** the ids of the rules that matched, in order */ matchedIds: string[] } {
  const sorted = [...blocks].sort((a, b) => a.position - b.position);
  if (!rules?.length) return { blocks: sorted, matched: 0, matchedIds: [] };
  let greeting: string | undefined;
  let greetingStyle: MsgStyle | undefined;
  const pins: string[] = [];
  const hidden = new Set<string>();
  let matched = 0;
  const matchedIds: string[] = [];
  for (const r of rules) {
    if (!ruleMatches(r, v)) continue;
    matched++;
    matchedIds.push(r.id);
    for (const a of r.then) {
      if (a.t === "greeting" && !greeting && a.v.trim()) { greeting = a.v.trim(); greetingStyle = a.s; }
      if (a.t === "pin" && !pins.includes(a.v)) pins.push(a.v);
      if (a.t === "hide") hidden.add(a.v);
    }
  }
  let visible = sorted.filter((b) => !hidden.has(b.id));
  // rules must never leave a visitor with an empty page: if they would hide every card, show them all
  if (!visible.length && sorted.length) visible = sorted;
  const top = pins.map((id) => visible.find((b) => b.id === id)).filter((b): b is BlockRow => !!b);
  const rest = visible.filter((b) => !top.includes(b));
  return { greeting, greetingStyle, blocks: [...top, ...rest].map((b, i) => ({ ...b, position: i })), matched, matchedIds };
}

const ABBR: Record<string, string> = { ig: "Instagram", tt: "TikTok", yt: "YouTube", tw: "X", x: "X", fb: "Facebook", wa: "WhatsApp", li: "LinkedIn", sc: "Snapchat", tg: "Telegram" };

/** The app a visit came from, read from the in-app browser's name. Many apps (especially on Android) send no referrer but still name themselves here. */
export function inAppSource(ua: string): string | null {
  const u = ua.toLowerCase();
  // In-app browser user-agents. Many apps (especially on Android) put their name here
  // even when they send no referrer, so this is our most reliable signal for real traffic.
  if (/tiktok|musical_ly|bytedance|trill/.test(u)) return "TikTok";
  if (/instagram/.test(u)) return "Instagram";
  if (/fban|fbav|fb_iab|fbios|\bfb_/.test(u)) return "Facebook";
  if (/whatsapp/.test(u)) return "WhatsApp";
  if (/telegram/.test(u)) return "Telegram";
  if (/snapchat|snap /.test(u)) return "Snapchat";
  if (/linkedinapp|linkedin/.test(u)) return "LinkedIn";
  if (/twitter|twitterandroid/.test(u)) return "X";
  return null;
}

/** Works out where a visitor came from: ?ref=, a bio link tag, the referrer, or the in-app browser. */
export function detectSource(opts: { ref?: string | null; tag?: string | null; referrer?: string | null; ua?: string | null }): string | null {
  const norm = (s?: string | null) => {
    if (!s) return null;
    const k = s.toLowerCase();
    return SOURCES.find((x) => x.toLowerCase() === k) ?? ABBR[k] ?? null;
  };
  return norm(opts.ref) ?? norm(opts.tag) ?? norm(opts.referrer) ?? (opts.ua ? inAppSource(opts.ua) : null);
}

export const newRuleId = () => Math.random().toString(36).slice(2, 10);

export function blockLabel(b: Pick<BlockRow, "data" | "link" | "kind">) {
  return b.data.title || b.link?.title || b.data.text?.slice(0, 40) || b.kind;
}

/** A date for people: "Thu 31 Dec, 9:00 am", always in West Africa time so the server and the browser agree. */
export function fmtWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hourCycle: "h12" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.weekday} ${p.day} ${p.month}, ${p.hour}:${p.minute} ${String(p.dayPeriod).toLowerCase()}`;
}

/** A rule in plain words for a list: "TikTok visitors · “Hey TikTok fam”". */
export function ruleLabel(r: SmartRule): string {
  const parts = r.when.map((c) => c.t === "source" ? `${c.v} visitors` : c.t === "country" ? `Visitors in ${countryLabel(c.v)}` : c.t === "returning" ? (c.v === "yes" ? "Returning visitors" : "New visitors") : c.t === "device" ? (c.v === "phone" ? "People on a phone" : "People on a computer") : c.t === "before" ? `Before ${fmtWhen(c.v)}` : `After ${fmtWhen(c.v)}`);
  const g = r.then.find((a): a is Extract<Action, { t: "greeting" }> => a.t === "greeting" && !!a.v.trim());
  const base = parts.join(" · ") || "Everyone";
  return g ? `${base} · “${g.v.trim().length > 28 ? g.v.trim().slice(0, 27) + "…" : g.v.trim()}”` : base;
}

/** Why a rule can never match, in plain words, or null if it can. All conditions must be true together (AND). */
export function neverMatchReason(when: Cond[]): string | null {
  for (const t of ["source", "country", "returning", "device"] as const) {
    const vals = new Set(when.filter((c) => c.t === t).map((c) => (c as { v: string }).v.toLowerCase()));
    if (vals.size > 1) return "This can never match. Make a second rule to cover both.";
  }
  const befores = when.filter((c) => c.t === "before").map((c) => new Date(c.v).getTime());
  const afters = when.filter((c) => c.t === "after").map((c) => new Date(c.v).getTime());
  if (befores.length && afters.length && Math.min(...befores) <= Math.max(...afters)) return "This can never match. The “after” date is not earlier than the “before” date.";
  return null;
}

/**
 * Plain notes about rules that get in each other's way, by rule id.
 * A hidden card always wins over a pin, and the first matching greeting wins.
 */
export function ruleNotes(rules: SmartRule[], visibleIds?: readonly string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const add = (id: string, t: string) => { const l = (out[id] ??= []); if (!l.includes(t)) l.push(t); };
  const may = (r: SmartRule) => r.enabled && !neverMatchReason(r.when);
  rules.forEach((r, i) => {
    if (!may(r)) return;
    // a rule that hides every card on the page: visitors are shown all the cards instead (see applyRules)
    if (visibleIds?.length) {
      const hides = new Set(r.then.filter((b) => b.t === "hide").map((b) => b.v));
      if (visibleIds.every((id) => hides.has(id))) add(r.id, "This rule would hide everything, so visitors will see all your cards instead.");
    }
    for (const a of r.then) {
      if (a.t === "pin") {
        const j = rules.findIndex((s) => may(s) && s.then.some((b) => b.t === "hide" && b.v === a.v));
        if (j >= 0) add(r.id, j === i ? "This rule also hides that card, so it stays hidden." : `Hidden by rule ${j + 1}, so this pin is skipped when both apply.`);
      }
      if (a.t === "greeting" && a.v.trim()) {
        const j = rules.findIndex((s, k) => k < i && may(s) && s.then.some((b) => b.t === "greeting" && b.v.trim()));
        if (j >= 0) add(r.id, `Rule ${j + 1} decides the greeting first when both apply.`);
      }
    }
  });
  return out;
}

const SOURCE_SET = new Set(SOURCES);
const COUNTRY_SET = new Set(COUNTRIES.map(([c]) => c));
const validCond = (c: unknown): c is Cond => {
  if (!c || typeof c !== "object") return false;
  const x = c as { t?: unknown; v?: unknown };
  if (typeof x.v !== "string") return false;
  switch (x.t) {
    case "source": return SOURCE_SET.has(x.v);
    case "country": return COUNTRY_SET.has(x.v);
    case "before": case "after": return !Number.isNaN(new Date(x.v).getTime());
    case "returning": return x.v === "yes" || x.v === "no";
    case "device": return x.v === "phone" || x.v === "computer";
    default: return false;
  }
};

export type CleanResult = { ok: true; rules: SmartRule[]; notices: string[] } | { ok: false; error: string };

/**
 * Checks a rule list before it is saved. It never widens a rule: a condition we do not
 * recognise rejects the whole save. Actions that point at deleted cards are dropped (and
 * reported); a rule left with nothing to do is dropped (and reported).
 */
export function cleanRules(input: unknown, blockIds: ReadonlySet<string>, fonts: readonly string[]): CleanResult {
  if (!Array.isArray(input)) return { ok: false, error: "We couldn't read those rules. Reload the page and try again." };
  if (input.length > MAX_RULES) return { ok: false, error: `You can have up to ${MAX_RULES} rules. Remove some and try again.` };
  const out: SmartRule[] = [];
  const notices: string[] = [];
  const seen = new Set<string>();
  for (let n = 0; n < input.length; n++) {
    const r = input[n] as Partial<SmartRule> | null;
    const name = `Rule ${n + 1}`;
    if (!r || typeof r !== "object" || !Array.isArray(r.when) || !Array.isArray(r.then)) return { ok: false, error: `${name} could not be read. Reload the page and try again.` };
    if (r.when.length > MAX_CONDS) return { ok: false, error: `${name} has more than ${MAX_CONDS} conditions. Remove some or split it into two rules.` };
    if (r.then.length > MAX_ACTIONS) return { ok: false, error: `${name} does more than ${MAX_ACTIONS} things. Remove some or split it into two rules.` };
    if (!r.when.every(validCond)) return { ok: false, error: `${name} has a condition we don't recognise. Open it, fix or remove that condition, and save again.` };
    const id = String(r.id ?? "").slice(0, 12);
    if (!id || seen.has(id)) return { ok: false, error: `${name} could not be read. Reload the page and try again.` };
    seen.add(id);
    const then: Action[] = [];
    for (const a of r.then as unknown[]) {
      const x = a as { t?: unknown; v?: unknown; s?: unknown } | null;
      if (!x || typeof x.v !== "string") return { ok: false, error: `${name} has an action we don't recognise.` };
      if (x.t === "greeting") {
        if (!x.v.trim()) { notices.push(`${name}: an empty greeting was removed.`); continue; }
        const st = cleanMsgStyle(x.s, fonts);
        then.push({ t: "greeting", v: x.v.trim().slice(0, MAX_GREETING), ...(st ? { s: st } : {}) });
      } else if (x.t === "pin" || x.t === "hide") {
        if (!blockIds.has(x.v)) { notices.push(`${name}: a card it pointed at was deleted, so that step was removed.`); continue; }
        then.push({ t: x.t, v: x.v });
      } else return { ok: false, error: `${name} has an action we don't recognise.` };
    }
    if (!then.length) { notices.push(`${name} had nothing left to do, so it was removed.`); continue; }
    out.push({ id, enabled: !!r.enabled, when: r.when as Cond[], then });
  }
  return { ok: true, rules: out, notices };
}
