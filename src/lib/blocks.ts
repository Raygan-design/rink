import type { BlockKind } from "@/lib/types";

export interface FieldDef {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "textarea" | "datetime" | "image" | "select";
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
    { key: "phone", label: "Number (with country code)", placeholder: "2348012345678" },
    { key: "message", label: "Pre-filled message", placeholder: "Hi! I saw your page" },
  ],
  tip: [
    { key: "title", label: "Card text", placeholder: "Send a tip" },
    { key: "subtitle", label: "Short line", placeholder: "Buy me a coffee" },
    { key: "url", label: "Payment link", placeholder: "paystack.com/pay/you" },
  ],
  map: [
    { key: "title", label: "Name", placeholder: "Our shop" },
    { key: "address", label: "Address", placeholder: "Lekki Phase 1, Lagos" },
  ],
  video: [
    { key: "title", label: "Title", placeholder: "Watch my latest" },
    { key: "url", label: "Video link", placeholder: "youtube.com/watch?v=…" },
  ],
  music: [
    { key: "title", label: "Title", placeholder: "Listen on Spotify" },
    { key: "url", label: "Music link", placeholder: "open.spotify.com/…" },
  ],
  photo: [
    { key: "title", label: "Caption", placeholder: "Studio, Surulere" },
    { key: "image", label: "Photo", type: "image" },
  ],
  // which form it opens is chosen in the editor (data.form_id); the card's words are here
  form: [
    { key: "title", label: "Card text", placeholder: "Book me" },
    { key: "subtitle", label: "Short line", placeholder: "Takes a minute" },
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
  form: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big card, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  tip: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  map: [{ value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Big picture, title below" }, { value: "bold", label: "Colour block", hint: "Solid colour, big text" }],
  video: [{ value: "player", label: "Video player", hint: "Plays right on your page" }, { value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Thumbnail, title below" }],
  music: [{ value: "player", label: "Music player", hint: "Plays right on your page" }, { value: "classic", label: "Slim row", hint: "Small icon and title" }, { value: "card", label: "Picture card", hint: "Cover, title below" }],
  note: [{ value: "quote", label: "Quote", hint: "Big quote mark" }, { value: "plain", label: "Plain", hint: "Just the words" }, { value: "highlight", label: "Highlight", hint: "Accent colour" }],
  photo: [{ value: "wide", label: "Wide photo", hint: "Fills the width" }, { value: "square", label: "Square photo", hint: "Equal sides" }, { value: "round", label: "Round photo", hint: "Circle crop" }],
};
