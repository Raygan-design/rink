import { guessTitle, normalisePhone } from "@/lib/blocks";

export interface LinkPlatform {
  key: string;
  label: string;
  abbr: string;
  color: string;
  /** shown in front of the input, so people only type their handle */
  prefix: string;
  placeholder: string;
}

/** The most common ones come first. "website" accepts any address. */
export const LINK_PLATFORMS: LinkPlatform[] = [
  { key: "instagram", label: "Instagram", abbr: "IG", color: "#E1306C", prefix: "instagram.com/", placeholder: "yourhandle" },
  { key: "tiktok", label: "TikTok", abbr: "TT", color: "#14130F", prefix: "tiktok.com/@", placeholder: "yourhandle" },
  { key: "youtube", label: "YouTube", abbr: "YT", color: "#FF0000", prefix: "youtube.com/@", placeholder: "yourchannel" },
  { key: "whatsapp", label: "WhatsApp", abbr: "WA", color: "#25D366", prefix: "wa.me/", placeholder: "0801 234 5678" },
  { key: "x", label: "X", abbr: "X", color: "#14130F", prefix: "x.com/", placeholder: "yourhandle" },
  { key: "facebook", label: "Facebook", abbr: "f", color: "#0866FF", prefix: "facebook.com/", placeholder: "yourpage" },
  { key: "linkedin", label: "LinkedIn", abbr: "in", color: "#0A66C2", prefix: "linkedin.com/in/", placeholder: "yourname" },
  { key: "website", label: "Website", abbr: "www", color: "#6B6A63", prefix: "", placeholder: "yourwebsite.com" },
  { key: "snapchat", label: "Snapchat", abbr: "SC", color: "#FFC400", prefix: "snapchat.com/add/", placeholder: "yourhandle" },
  { key: "threads", label: "Threads", abbr: "@", color: "#14130F", prefix: "threads.net/@", placeholder: "yourhandle" },
  { key: "pinterest", label: "Pinterest", abbr: "P", color: "#E60023", prefix: "pinterest.com/", placeholder: "yourname" },
  { key: "twitch", label: "Twitch", abbr: "TV", color: "#9146FF", prefix: "twitch.tv/", placeholder: "yourchannel" },
  { key: "spotify", label: "Spotify", abbr: "SP", color: "#1ED760", prefix: "open.spotify.com/", placeholder: "artist/0abc… (paste the link)" },
  { key: "apple-music", label: "Apple Music", abbr: "AM", color: "#FA243C", prefix: "music.apple.com/", placeholder: "paste the link" },
  { key: "soundcloud", label: "SoundCloud", abbr: "SC", color: "#FF5500", prefix: "soundcloud.com/", placeholder: "yourname" },
  { key: "telegram", label: "Telegram", abbr: "TG", color: "#26A5E4", prefix: "t.me/", placeholder: "yourname" },
  { key: "github", label: "GitHub", abbr: "GH", color: "#14130F", prefix: "github.com/", placeholder: "yourname" },
  { key: "substack", label: "Substack", abbr: "S", color: "#FF6719", prefix: "substack.com/@", placeholder: "yourname" },
  // an email link opens their email app with your address filled in
  { key: "email", label: "Email", abbr: "@", color: "#2F6FED", prefix: "", placeholder: "you@email.com" },
  { key: "medium", label: "Medium", abbr: "M", color: "#14130F", prefix: "medium.com/@", placeholder: "yourname" },
  { key: "reddit", label: "Reddit", abbr: "R", color: "#FF4500", prefix: "reddit.com/user/", placeholder: "yourname" },
];

/** Shown as quick chips; the rest live under "More". */
export const FEATURED_PLATFORMS = LINK_PLATFORMS.slice(0, 8);

export const platformByKey = (key: string) => LINK_PLATFORMS.find((p) => p.key === key) ?? LINK_PLATFORMS[7];

/**
 * Turns what someone typed into a full link.
 * "mylogin" + Instagram → https://instagram.com/mylogin. A pasted full link is kept as it is.
 */
export function buildUrl(p: LinkPlatform, raw: string, cc = "233"): string {
  const v = raw.trim();
  if (!v) return "";
  if (p.key === "email") return `mailto:${v.replace(/^mailto:/i, "").replace(/\s+/g, "")}`;
  if (/^https?:\/\//i.test(v)) return v;
  if (p.key === "website" || !p.prefix) return `https://${v.replace(/^\/+/, "")}`;
  const host = p.prefix.split("/")[0];
  if (v.toLowerCase().includes(host)) return `https://${v.replace(/^\/+/, "")}`;
  let handle = v.replace(/^@/, "").replace(/^\/+/, "");
  if (p.key === "whatsapp") handle = normalisePhone(v, cc) || handle.replace(/[^\d]/g, "");
  return `https://${p.prefix}${handle}`;
}

/** A friendly title: "YouTube" for YouTube, the site name for a website. */
export function titleFor(p: LinkPlatform, raw: string): string {
  if (p.key === "email") return "Email me";
  if (p.key !== "website") return p.label;
  return guessTitle(buildUrl(p, raw)) || "Website";
}

/** True when someone typed or pasted a whole link rather than just a handle. */
export function isFullLink(v: string): boolean {
  const t = v.trim();
  return /^(https?:)?\/\//i.test(t) || /^[\w-]+(\.[\w-]+)+\//.test(t);
}

/** Which platform a pasted link belongs to, if we know it. */
export function detectPlatform(v: string): LinkPlatform | null {
  if (/^mailto:|^[^\s@/]+@[^\s@/]+\.[a-z]{2,}$/i.test(v.trim())) return platformByKey("email");
  if (!isFullLink(v)) return null;
  const t = v.toLowerCase();
  return LINK_PLATFORMS.find((x) => x.prefix && t.includes(x.prefix.split("/")[0])) ?? null;
}
