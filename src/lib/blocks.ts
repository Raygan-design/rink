import type { BlockKind } from "@/lib/types";

export interface FieldDef {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "textarea" | "datetime" | "image" | "select" | "phone";
  options?: { value: string; label: string }[];
}

/** Fields shown when a block is expanded in the editor. Keys match what the public page reads. */
export const FIELDS: Record<BlockKind, FieldDef[]> = {
  link: [],
  heading: [{ key: "title", label: "Heading", placeholder: "My latest" }],
  note: [{ key: "text", label: "Text", placeholder: "Say something to your visitors", type: "textarea" },
    { key: "subtitle", label: "Short line", placeholder: "Who said it, or leave empty" }],
  now: [{ key: "text", label: "What are you up to?", placeholder: "Listening to…, building…, reading…", type: "textarea" }],
  countdown: [
    { key: "title", label: "Title", placeholder: "New single out Friday" },
    { key: "label", label: "Small label", placeholder: "Coming soon" },
    { key: "at", label: "Date and time it ends", type: "datetime" },
    { key: "style", label: "Look", type: "select", options: [
      { value: "digital", label: "Digital watch" }, { value: "flip", label: "Flip cards" }, { value: "simple", label: "Simple text" },
    ] },
  ],
  whatsapp: [
    { key: "title", label: "Card text", placeholder: "Chat on WhatsApp" },
    { key: "phone", label: "WhatsApp number", placeholder: "0801 234 5678", type: "phone" },
    { key: "message", label: "Pre-filled message", placeholder: "Hi! I saw your page" },
  ],
  tip: [
    { key: "title", label: "Card text", placeholder: "Send a tip" },
    { key: "subtitle", label: "Short line", placeholder: "Buy me a coffee" },
    { key: "url", label: "Payment link", placeholder: "https://paystack.com/pay/you" },
  ],
  map: [
    { key: "title", label: "Name", placeholder: "Our shop" },
    { key: "address", label: "Address", placeholder: "Lekki Phase 1, Lagos" },
  ],
  video: [
    { key: "title", label: "Title", placeholder: "Watch my latest" },
    { key: "url", label: "Video link", placeholder: "https://youtube.com/watch?v=…" },
  ],
  music: [
    { key: "title", label: "Title", placeholder: "Listen on Spotify" },
    { key: "url", label: "Music link", placeholder: "https://open.spotify.com/…" },
  ],
  photo: [
    { key: "title", label: "Caption", placeholder: "Studio, Surulere" },
    { key: "image", label: "Photo", type: "image" },
    { key: "alt", label: "Describe the photo", placeholder: "For people who cannot see it, like “Bride and groom laughing”" },
  ],
  // which form it opens is chosen in the editor (data.form_id); the card's words are here
  form: [
    { key: "title", label: "Title on your page", placeholder: "Contact me" },
    { key: "subtitle", label: "Small line under it", placeholder: "Tell me what you need" },
  ],
};

export const ADDABLE: BlockKind[] = ["note", "heading", "now", "countdown", "whatsapp", "tip", "map", "video", "music", "photo", "form"];

/**
 * How wide a new card starts. "s" and "t" read as half a row, the rest as a
 * whole one. Players and the badge-and-arrow cards need the whole row.
 */
export const DEFAULT_SIZE: Record<BlockKind, "s" | "w" | "t" | "l" | "full"> = {
  link: "w", heading: "full", note: "w", now: "s", countdown: "w",
  whatsapp: "s", tip: "w", map: "w", video: "w", music: "w", photo: "t", form: "w",
};

export const DEFAULT_DATA: Partial<Record<BlockKind, Record<string, string>>> = {
  note: { text: "Write something here." },
  heading: { title: "Heading" },
  now: { text: "What are you up to right now?" },
  countdown: { title: "Something big is coming", label: "Coming soon", style: "digital" },
  whatsapp: { title: "Chat on WhatsApp" },
  tip: { title: "Send a tip" },
  map: { title: "Find us" },
  video: { title: "Watch" },
  music: { title: "Listen" },
  photo: { title: "" },
  form: { title: "", subtitle: "" },
};

const KNOWN: [RegExp, string][] = [
  [/instagram\.com/, "Instagram"], [/tiktok\.com/, "TikTok"], [/youtube\.com|youtu\.be/, "YouTube"],
  [/(^|\.)x\.com$|twitter\.com/, "X"], [/facebook\.com|fb\.com/, "Facebook"], [/linkedin\.com/, "LinkedIn"],
  [/spotify\.com/, "Spotify"], [/music\.apple\.com/, "Apple Music"], [/soundcloud\.com/, "SoundCloud"],
  [/wa\.me|whatsapp\.com/, "WhatsApp"], [/t\.me|telegram/, "Telegram"], [/github\.com/, "GitHub"],
  [/substack\.com/, "Substack"], [/(^|\.)medium\.com/, "Medium"], [/(^|\.)reddit\.com|redd\.it/, "Reddit"],
  [/threads\.net/, "Threads"], [/pinterest\./, "Pinterest"], [/selar\.co|paystack\.com|flutterwave\.com|gumroad\.com/, "Shop"],
  [/calendly\.com|cal\.com/, "Book a call"], [/behance\.net/, "Behance"], [/dribbble\.com/, "Dribbble"],
];

/** A friendly title from a pasted URL: instagram.com/x → "Instagram", otherwise the site name. */
export function guessTitle(url: string): string {
  if (/^mailto:/i.test(url.trim())) return "Email me";
  let host = "";
  try { host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, ""); } catch { return ""; }
  for (const [re, name] of KNOWN) if (re.test(host)) return name;
  const base = host.split(".")[0] ?? host;
  return base ? base[0].toUpperCase() + base.slice(1) : host;
}

export interface LookDef { value: string; label: string; hint: string }

/** How each kind of block can be shown. The first option that matches the layout is the default. */
export const LOOKS: Partial<Record<BlockKind, LookDef[]>> = {
  link: [{ value: "player", label: "Video player", hint: "Plays right on your page" }, { value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  whatsapp: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  tip: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  map: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  video: [{ value: "player", label: "Video player", hint: "Plays right on your page" }, { value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Thumbnail, title below" }],
  music: [{ value: "player", label: "Music player", hint: "Plays right on your page" }, { value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Cover, title below" }],
  note: [{ value: "quote", label: "Quote", hint: "Big quote mark" }, { value: "plain", label: "Plain", hint: "Just the words" }, { value: "highlight", label: "Highlight", hint: "Accent colour" }],
  photo: [{ value: "wide", label: "Wide photo", hint: "Fills the width" }, { value: "square", label: "Square photo", hint: "Equal sides" }, { value: "round", label: "Round photo", hint: "Circle crop" }],
};

// ───────────────────────── cards that open an address

/** Countries for a WhatsApp number written the local way (0801…). Ghana first. */
export const COUNTRY_CODES: { code: string; label: string }[] = [
  { code: "233", label: "Ghana +233" }, { code: "234", label: "Nigeria +234" }, { code: "254", label: "Kenya +254" },
  { code: "27", label: "South Africa +27" }, { code: "256", label: "Uganda +256" }, { code: "255", label: "Tanzania +255" },
  { code: "250", label: "Rwanda +250" }, { code: "237", label: "Cameroon +237" }, { code: "225", label: "Côte d’Ivoire +225" },
  { code: "221", label: "Senegal +221" }, { code: "251", label: "Ethiopia +251" }, { code: "20", label: "Egypt +20" },
  { code: "44", label: "United Kingdom +44" }, { code: "1", label: "US and Canada +1" },
];

/**
 * A WhatsApp number as full international digits (what wa.me needs).
 * "0801 234 5678" with Nigeria becomes 2348012345678; "+233 24 123 4567" and "233241234567" are kept.
 */
export function normalisePhone(raw: string | undefined, cc = "233") {
  const text = (raw ?? "").trim();
  const digits = text.replace(/\D/g, "");
  if (!digits) return "";
  if (text.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return cc + digits.slice(1);
  if (digits.startsWith(cc) && digits.length > 10) return digits;
  return digits.length <= 10 ? cc + digits : digits;
}

/** Phone country codes by country (two letters), for numbers typed the local way (0801…). */
export const DIAL_CODES: Record<string, string> = { GH: "233", NG: "234", KE: "254", ZA: "27", UG: "256", TZ: "255", RW: "250", CM: "237", CI: "225", SN: "221", ET: "251", EG: "20", GB: "44", US: "1", CA: "1" };

/** The address a Tip, Video, Music, WhatsApp or Map card opens, or "" while the card is unfinished. */
export function cardDestination(kind: BlockKind, data: Record<string, string>): string {
  if (kind === "tip" || kind === "video" || kind === "music") return data.url && /^https?:\/\//i.test(data.url.trim()) ? data.url.trim() : "";
  if (kind === "whatsapp") {
    const n = normalisePhone(data.phone, data.cc || "233");
    if (n.length < 8 || n.length > 15) return "";
    return `https://wa.me/${n}${data.message ? `?text=${encodeURIComponent(data.message)}` : ""}`;
  }
  if (kind === "map") return data.address?.trim() ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.address.trim())}` : "";
  return "";
}

/** Kinds whose taps are counted through a short link of their own (so Insights shows them). */
export const TRACKED_KINDS: BlockKind[] = ["tip", "video", "music", "whatsapp", "map"];

/** A card with nothing to open yet: the editor warns about it and the live page leaves it out. */
export function isUnfinished(b: { kind: BlockKind; data: Record<string, string>; link?: unknown }): boolean {
  if (b.kind === "photo") return !b.data.image;
  if (b.kind === "countdown") return Number.isNaN(new Date(b.data.at ?? "").getTime());
  if (!TRACKED_KINDS.includes(b.kind)) return false;
  return !b.link && !cardDestination(b.kind, b.data);
}
