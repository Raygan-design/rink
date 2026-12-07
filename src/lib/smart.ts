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

export interface SmartRule { id: string; enabled: boolean; when: Cond[]; then: Action[] }

export interface Visitor { source: string | null; country: string | null; returning: boolean; now: number; /** the kind of device, from the browser name; unknown counts as a computer */ device?: "phone" | "computer" | null }

export const SOURCES = ["TikTok", "Instagram", "YouTube", "X", "Facebook", "WhatsApp", "LinkedIn", "Snapchat", "Telegram", "Google"];

export const COUNTRIES: [string, string][] = [
  ["NG", "Nigeria"], ["GH", "Ghana"], ["KE", "Kenya"], ["ZA", "South Africa"], ["UG", "Uganda"], ["TZ", "Tanzania"],
  ["RW", "Rwanda"], ["SN", "Senegal"], ["CI", "Côte d'Ivoire"], ["CM", "Cameroon"], ["EG", "Egypt"], ["ET", "Ethiopia"],
  ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"], ["DE", "Germany"], ["FR", "France"], ["AE", "United Arab Emirates"],
  ["IN", "India"], ["BR", "Brazil"],
];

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

export const ruleMatches = (r: SmartRule, v: Visitor) => r.enabled && r.when.every((c) => matches(c, v));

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

/** Works out where a visitor came from: ?ref=, a bio link tag, the referrer, or the in-app browser. */
export function detectSource(opts: { ref?: string | null; tag?: string | null; referrer?: string | null; ua?: string | null }): string | null {
  const norm = (s?: string | null) => {
    if (!s) return null;
    const k = s.toLowerCase();
    return SOURCES.find((x) => x.toLowerCase() === k) ?? ABBR[k] ?? null;
  };
  const fromUA = (ua: string) => {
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
  };
  return norm(opts.ref) ?? norm(opts.tag) ?? norm(opts.referrer) ?? (opts.ua ? fromUA(opts.ua) : null);
}

export const newRuleId = () => Math.random().toString(36).slice(2, 10);

export function blockLabel(b: Pick<BlockRow, "data" | "link" | "kind">) {
  return b.data.title || b.link?.title || b.data.text?.slice(0, 40) || b.kind;
}

/** A rule in plain words for a list: "TikTok visitors · “Hey TikTok fam”". */
export function ruleLabel(r: SmartRule): string {
  const parts = r.when.map((c) => c.t === "source" ? `${c.v} visitors` : c.t === "country" ? `Visitors in ${countryLabel(c.v)}` : c.t === "returning" ? (c.v === "yes" ? "Returning visitors" : "New visitors") : c.t === "device" ? (c.v === "phone" ? "People on a phone" : "People on a computer") : c.t === "before" ? `Before ${c.v}` : `After ${c.v}`);
  const g = r.then.find((a): a is Extract<Action, { t: "greeting" }> => a.t === "greeting" && !!a.v.trim());
  const base = parts.join(" · ") || "Everyone";
  return g ? `${base} · “${g.v.trim().length > 28 ? g.v.trim().slice(0, 27) + "…" : g.v.trim()}”` : base;
}
