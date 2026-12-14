export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

/**
 * Short link endings and ids must not be guessable, so this uses the secure random source (Web Crypto, the same as
 * node's crypto.randomInt, and safe to import from client code), never Math.random. Rejection sampling keeps it even.
 */
export function randomSlug(len = 6) {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789";
  const limit = 256 - (256 % chars.length);
  let out = "";
  while (out.length < len) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(len * 2));
    for (const b of bytes) {
      if (b < limit && out.length < len) out += chars[b % chars.length];
    }
  }
  return out;
}

export function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

/** A web link, or an email link (mailto:you@email.com) for an Email card or icon. */
export function isLinkUrl(value: string) {
  if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value.trim())) return true;
  return isHttpUrl(value);
}

/** Adds https:// when someone pastes "instagram.com/ayo". */
export function normaliseUrl(value: string) {
  const v = value.trim();
  if (!v) return "";
  return /^(https?:\/\/|mailto:)/i.test(v) ? v : `https://${v}`;
}

export function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** In words, as Figma's notifications say it: "just now", "5 minutes ago", "2 hours ago", "yesterday", "3 days ago". */
export function agoWords(iso: string) {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return m === 1 ? "1 minute ago" : `${m} minutes ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return h === 1 ? "1 hour ago" : `${h} hours ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/** The short form Figma uses in lists: "2 min", "1 h", "3 d". */
export function shortAgo(iso: string) {
  const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

export function fmtNumber(n: number) {
  return new Intl.NumberFormat("en-US").format(n);
}

/**
 * For number cards, so a figure never gets long: every digit under 100,000
 * (99,999), then K (900K), M (1.2M) and B, with one decimal at most.
 */
export function compactNumber(n: number) {
  const a = Math.abs(n);
  if (a < 100_000) return fmtNumber(n);
  const [div, unit] = a >= 1e9 ? [1e9, "B"] : a >= 1e6 ? [1e6, "M"] : [1e3, "K"];
  const v = Math.round((a / div) * 10) / 10;
  return `${n < 0 ? "-" : ""}${v}${unit}`;
}

function rgbOf(hex: string): [number, number, number] | null {
  let h = hex.trim().replace("#", "");
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split("").map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function luminance(hex: string) {
  const c = rgbOf(hex);
  if (!c) return 1;
  const [r, g, b] = c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colours (1 to 21). Needs 4.5 for normal text. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** White text when it reads well (4.5:1 or more) on this colour, otherwise near-black. */
export function readableOn(hex: string) {
  return contrast("#FFFFFF", hex) >= 4.5 ? "#FFFFFF" : "#14130F";
}

/** `hex` made darker, step by step, until it reads clearly (4.5 to 1) on `bg`: for coloured text on a light button. */
export function readableTextOn(hex: string, bg = "#FFFFFF") {
  let c = hex;
  for (let t = 0; t <= 1 && contrast(c, bg) < 4.5; t += 0.1) c = mixHex(hex, "#000000", t);
  return c;
}

/** A web address for a CSS url(): quoted, so a ) or a space inside it can't break out of it. */
export function cssUrl(u: string) {
  return `url("${u.replace(/["\\\n\r()]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)}")`;
}

/** A photo the owner uploaded to Rink's own storage (https only). Without Supabase set up (local demo) any https address is allowed. */
export function isOwnImage(value: string | undefined | null) {
  if (!value) return false;
  try {
    const u = new URL(value);
    if (u.protocol !== "https:") return false;
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base) return true;
    return u.host === new URL(base).host && u.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

/** "NG" → "Nigeria". Anything that isn't a country code is returned as it is. */
export function countryName(code: string | null | undefined) {
  if (!code) return "Unknown";
  if (!/^[A-Za-z]{2}$/.test(code)) return code;
  try { return regionNames?.of(code.toUpperCase()) ?? code; } catch { return code; }
}

export function plural(n: number, one: string, many = one + "s") {
  return `${fmtNumber(n)} ${n === 1 ? one : many}`;
}

/** For things that change rarely: "today", "5 days ago", "3 weeks ago", "2 months ago". */
export function sinceWords(iso: string) {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (d < 1) return "today";
  if (d < 7) return d === 1 ? "yesterday" : `${d} days ago`;
  if (d < 30) { const w = Math.floor(d / 7); return w === 1 ? "1 week ago" : `${w} weeks ago`; }
  if (d < 365) { const m = Math.floor(d / 30); return m === 1 ? "1 month ago" : `${m} months ago`; }
  const y = Math.floor(d / 365); return y === 1 ? "1 year ago" : `${y} years ago`;
}

/** Mixes two #RRGGBB colours: t = 0 gives a, t = 1 gives b. */
export function mixHex(a: string, b: string, t: number) {
  const n = (h: string, i: number) => parseInt(h.replace("#", "").slice(i, i + 2), 16);
  const c = (i: number) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * t).toString(16).padStart(2, "0");
  return `#${c(0)}${c(2)}${c(4)}`;
}

/** A ref for a pop-up menu: when it opens, scroll whatever holds it just far enough that all of it can be seen, so nobody has to scroll to reach the last item. */
export const revealOnOpen = (el: HTMLElement | null) => { el?.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
