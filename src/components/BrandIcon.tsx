import { Globe } from "lucide-react";
import {
  siApplemusic, siFacebook, siGithub, siInstagram, siMedium, siPinterest, siReddit, siSnapchat, siSoundcloud, siSpotify,
  siSubstack, siTelegram, siThreads, siTiktok, siTwitch, siWhatsapp, siX, siYoutube,
} from "simple-icons";

const LINKEDIN = "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z";

/** A plain envelope, for an email link. */
const ENVELOPE = "M3.6 4h16.8A2.6 2.6 0 0 1 23 6.6v10.8a2.6 2.6 0 0 1-2.6 2.6H3.6A2.6 2.6 0 0 1 1 17.4V6.6A2.6 2.6 0 0 1 3.6 4zm.2 2.4 7.6 5.7a1 1 0 0 0 1.2 0l7.6-5.7a.6.6 0 0 0-.4-.2H4.2a.6.6 0 0 0-.4.2zm16.8 2.5-7 5.3a2.6 2.6 0 0 1-3.2 0l-7-5.3v8.5c0 .2.2.4.4.4h16.4c.2 0 .4-.2.4-.4z";

/** Official brand glyphs (Simple Icons, CC0). */
export const BRAND: Record<string, { path: string; hex: string }> = {
  instagram: { path: siInstagram.path, hex: "#E1306C" },
  tiktok: { path: siTiktok.path, hex: "#14130F" },
  youtube: { path: siYoutube.path, hex: "#FF0000" },
  whatsapp: { path: siWhatsapp.path, hex: "#25D366" },
  x: { path: siX.path, hex: "#14130F" },
  facebook: { path: siFacebook.path, hex: "#0866FF" },
  linkedin: { path: LINKEDIN, hex: "#0A66C2" },
  snapchat: { path: siSnapchat.path, hex: "#FFFC00" },
  threads: { path: siThreads.path, hex: "#14130F" },
  pinterest: { path: siPinterest.path, hex: "#BD081C" },
  twitch: { path: siTwitch.path, hex: "#9146FF" },
  spotify: { path: siSpotify.path, hex: "#1ED760" },
  "apple-music": { path: siApplemusic.path, hex: "#FA243C" },
  soundcloud: { path: siSoundcloud.path, hex: "#FF5500" },
  telegram: { path: siTelegram.path, hex: "#26A5E4" },
  github: { path: siGithub.path, hex: "#14130F" },
  substack: { path: siSubstack.path, hex: "#FF6719" },
  email: { path: ENVELOPE, hex: "#2F6FED" },
  medium: { path: siMedium.path, hex: "#14130F" },
  reddit: { path: siReddit.path, hex: "#FF4500" },
};

/** Instagram's own look is a gradient from yellow through pink to blue-violet, not one flat pink. */
export const INSTAGRAM_GRADIENT = "radial-gradient(circle at 30% 107%, #FDF497 0%, #FDF497 5%, #FD5949 45%, #D6249F 60%, #285AEB 90%)";

const DARK_GLYPH = new Set(["snapchat"]); // Spotify is white on green, as in Figma

/** Just the glyph, in whatever colour you give it. */
export function BrandGlyph({ k, size = 20, color = "currentColor" }: { k: string; size?: number; color?: string }) {
  const b = BRAND[k];
  if (!b) return <Globe size={size} color={color} aria-hidden />;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill={color} aria-hidden>
      <path d={b.path} />
    </svg>
  );
}

/** Rounded tile in the brand colour with its glyph. */
export function BrandTile({ k, size = 40, radius }: { k: string; size?: number; radius?: number }) {
  const b = BRAND[k];
  return (
    <span className="grid shrink-0 place-items-center" style={{ width: size, height: size, borderRadius: radius ?? size * 0.3, background: k === "instagram" ? INSTAGRAM_GRADIENT : b?.hex ?? "#6B6A63" }}>
      <BrandGlyph k={k} size={size * 0.52} color={DARK_GLYPH.has(k) ? "#14130F" : "#FFFFFF"} />
    </span>
  );
}

const HOSTS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"], [/(^|\.)tiktok\.com$/, "tiktok"], [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
  [/^wa\.me$|whatsapp\.com$/, "whatsapp"], [/^x\.com$|twitter\.com$/, "x"], [/facebook\.com$|^fb\.com$/, "facebook"],
  [/linkedin\.com$/, "linkedin"], [/snapchat\.com$/, "snapchat"], [/threads\.net$/, "threads"], [/pinterest\./, "pinterest"],
  [/twitch\.tv$/, "twitch"], [/spotify\.com$/, "spotify"], [/music\.apple\.com$/, "apple-music"], [/soundcloud\.com$/, "soundcloud"],
  [/^t\.me$/, "telegram"], [/github\.com$/, "github"], [/substack\.com$/, "substack"], [/(^|\.)medium\.com$/, "medium"],
  [/(^|\.)reddit\.com$|^redd\.it$/, "reddit"],
];

/** Which brand a link belongs to, so its tile can show the real logo. */
export function brandKeyForUrl(url: string): string | null {
  if (/^mailto:/i.test(url.trim())) return "email";
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
    return HOSTS.find(([re]) => re.test(host))?.[1] ?? null;
  } catch { return null; }
}

/** A place you share your page: the real logo when there is one, else a coloured tile with a short label. */
export function PlaceTile({ k, size = 28, abbr, color }: { k: string; size?: number; abbr?: string; color?: string }) {
  if (BRAND[k]) return <BrandTile k={k} size={size} radius={Math.round(size * 0.3)} />;
  return (
    <span className="grid shrink-0 place-items-center font-bold text-white" style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), background: color ?? "#6B6A63", fontSize: Math.round(size * 0.34) }}>
      {abbr ?? "?"}
    </span>
  );
}

/**
 * A round icon that looks like the app's real one (Design → Icon colours →
 * Brand colours). "glyph": the white logo on the brand colour. "logo": the
 * logo's own shape drawn in its colour on white or black (YouTube's red play,
 * Spotify's green disc). Instagram has its gradient, TikTok its cyan and red.
 * Dark ones get a thin ring so they don't vanish on a dark page.
 */
const REAL: Record<string, { bg: string; fg: string; logo?: boolean; ring?: boolean }> = {
  instagram: { bg: INSTAGRAM_GRADIENT, fg: "#FFFFFF" },
  tiktok: { bg: "#000000", fg: "#FFFFFF", ring: true },
  youtube: { bg: "#FFFFFF", fg: "#FF0000", logo: true },
  whatsapp: { bg: "#25D366", fg: "#FFFFFF" },
  x: { bg: "#000000", fg: "#FFFFFF", ring: true },
  facebook: { bg: "#FFFFFF", fg: "#0866FF", logo: true },
  linkedin: { bg: "#0A66C2", fg: "#FFFFFF" },
  snapchat: { bg: "#FFFC00", fg: "#14130F" },
  threads: { bg: "#000000", fg: "#FFFFFF", ring: true },
  pinterest: { bg: "#FFFFFF", fg: "#E60023", logo: true },
  twitch: { bg: "#9146FF", fg: "#FFFFFF" },
  spotify: { bg: "#000000", fg: "#1ED760", logo: true, ring: true },
  "apple-music": { bg: "linear-gradient(180deg, #FA5C74, #FA243C)", fg: "#FFFFFF" },
  soundcloud: { bg: "linear-gradient(180deg, #FF8800, #FF3300)", fg: "#FFFFFF" },
  telegram: { bg: "#FFFFFF", fg: "#26A5E4", logo: true },
  github: { bg: "#181717", fg: "#FFFFFF", ring: true },
  substack: { bg: "#FF6719", fg: "#FFFFFF" },
  email: { bg: "#2F6FED", fg: "#FFFFFF" },
  medium: { bg: "#000000", fg: "#FFFFFF", ring: true },
  reddit: { bg: "#FFFFFF", fg: "#FF4500", logo: true },
};

export function RealBrandIcon({ k, size = 40 }: { k: string; size?: number }) {
  const r = REAL[k];
  const b = BRAND[k];
  if (!r || !b) return null;
  const g = Math.round(size * (r.logo ? 0.62 : 0.5));
  return (
    <span className="relative grid shrink-0 place-items-center overflow-hidden rounded-full"
      style={{ width: size, height: size, background: r.bg, boxShadow: r.ring ? "inset 0 0 0 1.5px rgba(255,255,255,0.22), 0 0 0 1px rgba(0,0,0,0.06)" : r.bg === "#FFFFFF" ? "0 0 0 1px rgba(0,0,0,0.08)" : undefined }}>
      {k === "tiktok" ? (
        // the TikTok note with its cyan and red edges
        <svg viewBox="0 0 24 24" width={g} height={g} aria-hidden>
          <path d={b.path} fill="#25F4EE" transform="translate(-0.7 -0.7)" />
          <path d={b.path} fill="#FE2C55" transform="translate(0.7 0.7)" />
          <path d={b.path} fill="#FFFFFF" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" width={g} height={g} fill={r.fg} aria-hidden><path d={b.path} /></svg>
      )}
    </span>
  );
}
