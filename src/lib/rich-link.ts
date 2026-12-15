/**
 * Words that carry a link are saved as plain text: `[the words](https://address)`.
 * Nothing else changes in the database; this file reads and shows that text.
 * Only https:// and http:// addresses count.
 */
export type Piece = { text: string; href?: string };

const LINK = /\[([^\]\n]{1,200})\]\((https?:\/\/[^\s()<>"]+)\)/gi;

export function pieces(raw: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of raw.matchAll(LINK)) {
    if (m.index > last) out.push({ text: raw.slice(last, m.index) });
    out.push({ text: m[1], href: m[2] });
    last = m.index + m[0].length;
  }
  if (last < raw.length) out.push({ text: raw.slice(last) });
  return out;
}

/** The text people read, with the link markings taken out (for previews and counting). */
export const plainText = (raw: string) => pieces(raw).map((p) => p.text).join("");

/** Cuts to at most `max` readable characters without splitting a link; also caps the saved length. */
export function clipRich(raw: string, max: number): string {
  let used = 0;
  let out = "";
  for (const p of pieces(raw)) {
    const room = max - used;
    if (room <= 0) break;
    if (p.href) {
      if (p.text.length <= room) { out += `[${p.text}](${p.href})`; used += p.text.length; } else { out += p.text.slice(0, room); used = max; }
    } else { out += p.text.slice(0, room); used += Math.min(p.text.length, room); }
  }
  return out.slice(0, max * 6);
}

/** Make a typed address safe to keep inside the brackets: https only, no spaces or brackets. Null if it isn't a web address. */
export function cleanAddress(input: string): string | null {
  let v = input.trim();
  if (!v) return null;
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
  try {
    const u = new URL(v);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes(".")) return null;
    return u.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  } catch { return null; }
}
