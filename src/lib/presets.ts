import type { Layout, Theme } from "@/lib/types";
import { DEFAULT_THEME } from "@/lib/types";

export const PAGE_COLOURS = ["#F6F5F1", "#FFE9E3", "#DDF3EA", "#E8F0FF", "#F1E8FF", "#FFE066", "#14130F", "#FF5A36"];

export interface Vibe { key: string; name: string; desc: string; theme: Theme }

export const VIBES: Vibe[] = [
  { key: "soft", name: "Soft", desc: "Gentle, warm, friendly",
    theme: { bg: "#FFE4EC", text: "#14130F", accent: "#FF8FB1", button: "#FFFFFF", buttonText: "#14130F", radius: 28, font: "dm-sans" } },
  { key: "bold", name: "Bold", desc: "Loud, high contrast",
    theme: { bg: "#14130F", text: "#FFFFFF", accent: "#FF5A36", button: "#2A2924", buttonText: "#FFFFFF", radius: 8, font: "space-grotesk" } },
  { key: "playful", name: "Playful", desc: "Bright and cheeky",
    theme: { bg: "#FFE066", text: "#14130F", accent: "#7C4DFF", button: "#FFFFFF", buttonText: "#14130F", radius: 18, font: "poppins" } },
  { key: "minimal", name: "Minimal", desc: "Clean and quiet",
    theme: { bg: "#FFFFFF", text: "#14130F", accent: "#14130F", button: "#F6F5F1", buttonText: "#14130F", radius: 10, font: "inter" } },
  { key: "luxe", name: "Luxe", desc: "Dark, polished, gold",
    theme: { bg: "#12261E", text: "#F4EBD0", accent: "#D4AF37", button: "#1C3A2D", buttonText: "#F4EBD0", radius: 12, font: "playfair" } },
  { key: "retro", name: "Retro", desc: "Cream, brown, grainy",
    theme: { bg: "#F3E3C3", text: "#3B2314", accent: "#8B4A2B", button: "#8B4A2B", buttonText: "#FFFFFF", radius: 4, font: "fraunces" } },
];

/** The six looks offered while setting up a page (Figma E3). */
const look = (bg: string, accent: string, dark = false): Theme => ({
  bg, text: dark ? "#FFFFFF" : "#14130F", accent, button: dark ? "#2A2926" : "#FFFFFF", buttonText: dark ? "#FFFFFF" : "#14130F", radius: 18, font: "space-grotesk",
});
export const FIRST_LOOKS: { key: string; name: string; theme: Theme }[] = [
  { key: "sunrise", name: "Sunrise", theme: look("#FFF6E0", "#E1306C") },
  { key: "soft", name: "Soft", theme: look("#FFE9E3", "#FF5A36") },
  { key: "midnight", name: "Midnight", theme: look("#14130F", "#FF5A36", true) },
  { key: "lime", name: "Lime", theme: look("#F1FFB8", "#14130F") },
  { key: "ocean", name: "Ocean", theme: look("#DDEBFF", "#1D4ED8") },
  { key: "kente", name: "Kente", theme: look("#FFD23F", "#0F7B3E") },
];

export function vibeTheme(key: string): Theme {
  return VIBES.find((v) => v.key === key)?.theme ?? DEFAULT_THEME;
}

export interface UseCase { key: string; label: string; desc: string; layout: Layout; ideas: string[] }

export const USE_CASES: UseCase[] = [
  { key: "musician", label: "Musician", desc: "Release countdown, streaming, tips", layout: "bento", ideas: ["Spotify", "YouTube", "Apple Music"] },
  { key: "creator", label: "Podcaster / YouTuber", desc: "Latest episode, subscribe, sponsors", layout: "bento", ideas: ["YouTube", "Spotify", "Newsletter"] },
  { key: "visual", label: "Photographer / Designer", desc: "Gallery, booking, price list", layout: "bento", ideas: ["Portfolio", "Instagram", "Book a shoot"] },
  { key: "coach", label: "Coach / Consultant", desc: "Book a call, testimonials", layout: "featured", ideas: ["Book a call", "Free guide", "LinkedIn"] },
  { key: "business", label: "Small business", desc: "Catalog, WhatsApp orders, hours", layout: "bento", ideas: ["Shop", "WhatsApp", "Instagram"] },
  { key: "event", label: "Event / Promoter", desc: "RSVP, tickets, countdown", layout: "featured", ideas: ["Tickets", "RSVP", "Line-up"] },
  { key: "community", label: "Church / Community", desc: "Livestream, giving, events", layout: "list", ideas: ["Watch live", "Give", "Events"] },
  { key: "student", label: "Student / Job seeker", desc: "CV, portfolio, contact", layout: "list", ideas: ["CV", "Portfolio", "LinkedIn"] },
  { key: "other", label: "Something else", desc: "Start blank and build", layout: "bento", ideas: ["Website", "Instagram", "Contact"] },
];

export interface Platform { key: string; label: string; tag: string; color: string; abbr: string }

/** Places someone can put their page link. Each gets its own tagged URL: /username/<tag>. */
export const PLATFORMS: Platform[] = [
  { key: "instagram", label: "Instagram bio", tag: "ig", color: "#E1306C", abbr: "IG" },
  { key: "tiktok", label: "TikTok bio", tag: "tt", color: "#14130F", abbr: "TT" },
  { key: "youtube", label: "YouTube description", tag: "yt", color: "#FF0033", abbr: "YT" },
  { key: "whatsapp", label: "WhatsApp status", tag: "wa", color: "#25D366", abbr: "WA" },
  { key: "x", label: "X bio", tag: "x", color: "#14130F", abbr: "X" },
  { key: "linkedin", label: "LinkedIn", tag: "in", color: "#0A66C2", abbr: "in" },
  { key: "facebook", label: "Facebook", tag: "fb", color: "#1877F2", abbr: "f" },
  { key: "email", label: "Email signature", tag: "mail", color: "#3B6EF5", abbr: "@" },
  { key: "qr", label: "QR / print", tag: "qr", color: "#7C4DFF", abbr: "QR" },
  { key: "other", label: "Other", tag: "other", color: "#B9B6A8", abbr: "+" },
];

/** The name of the look a page uses, for "6 cards · Soft theme". */
export function themeName(t: Theme): string {
  const same = (a?: string, b?: string) => (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
  const hit = [...VIBES, ...FIRST_LOOKS].find((v) => same(v.theme.bg, t.bg) && same(v.theme.accent, t.accent));
  return hit ? hit.name : "Custom";
}
