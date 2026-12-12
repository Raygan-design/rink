export interface Embed { src: string; ratio?: string; height?: number }

const ID = /^[\w-]{6,64}$/;
const LIST_ID = /^[\w-]{10,64}$/;
const SPOTIFY_KINDS = new Set(["track", "album", "playlist", "artist", "episode", "show"]);
const SPOTIFY_ID = /^[A-Za-z0-9]{10,40}$/;

/** Turns a pasted video or music link into something we can play right on the page. */
export function embedFor(raw: string | undefined): Embed | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const parts = u.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" && parts[0] && ID.test(parts[0])) return { src: `https://www.youtube-nocookie.com/embed/${parts[0]}`, ratio: "16/9" };
  if (host === "youtube.com" || host.endsWith(".youtube.com")) {
    const id = u.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] : null);
    if (id && ID.test(id)) return { src: `https://www.youtube-nocookie.com/embed/${id}`, ratio: parts[0] === "shorts" ? "9/16" : "16/9" };
    const list = u.searchParams.get("list");
    if (list && LIST_ID.test(list)) return { src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, ratio: "16/9" };
  }
  if (host === "vimeo.com" && /^\d+$/.test(parts[0] ?? "")) return { src: `https://player.vimeo.com/video/${parts[0]}`, ratio: "16/9" };
  if (host === "tiktok.com") {
    const i = parts.indexOf("video");
    if (i >= 0 && /^\d{6,25}$/.test(parts[i + 1] ?? "")) return { src: `https://www.tiktok.com/embed/v2/${parts[i + 1]}`, height: 560 };
  }
  if (host === "open.spotify.com" && parts.length >= 2) {
    const kind = parts[0].startsWith("intl-") ? parts[1] : parts[0];
    const rest = parts[0].startsWith("intl-") ? parts.slice(2) : parts.slice(1);
    if (!SPOTIFY_KINDS.has(kind) || !rest.length || !rest.every((p) => SPOTIFY_ID.test(p))) return null;
    return { src: `https://open.spotify.com/embed/${kind}/${rest.join("/")}`, height: kind === "track" || kind === "episode" ? 152 : 352 };
  }
  if (host === "soundcloud.com") return { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(u.href)}&visual=false`, height: 166 };
  if (host === "music.apple.com") return { src: `https://embed.music.apple.com${u.pathname}`, height: parts.includes("song") || u.searchParams.has("i") ? 175 : 450 };
  return null;
}
