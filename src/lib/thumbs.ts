/** A picture for a video link, with no API key needed. YouTube and Vimeo for now. */
export function videoThumb(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`); } catch { return null; }
  const host = u.hostname.replace(/^www\.|^m\./, "");
  const parts = u.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  if (host === "youtu.be") id = parts[0] ?? null;
  else if (host.endsWith("youtube.com")) id = u.searchParams.get("v") ?? (["shorts", "embed", "live"].includes(parts[0]) ? parts[1] ?? null : null);
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
  if (host === "vimeo.com" && /^\d+$/.test(parts[0] ?? "")) return `https://vumbnail.com/${parts[0]}.jpg`;
  return null;
}

/** Sites that block link previews or only return a logo, and video sites that have their own thumbnail. */
const NO_PREVIEW = /(^|\.)(instagram\.com|facebook\.com|fb\.com|fb\.me|tiktok\.com|x\.com|twitter\.com|t\.co|linkedin\.com|wa\.me|whatsapp\.com|threads\.net|youtube\.com|youtu\.be|vimeo\.com)$/;

/** True for an ordinary website where looking for a share picture makes sense. */
export function wantsSitePreview(raw: string | null | undefined): boolean {
  if (!raw || /^mailto:/i.test(raw.trim())) return false;
  try {
    const u = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
    return !NO_PREVIEW.test(u.hostname.toLowerCase());
  } catch { return false; }
}
