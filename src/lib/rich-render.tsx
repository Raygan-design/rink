import type { ReactNode } from "react";
import { linkify } from "@/lib/linkify";
import { pieces } from "@/lib/rich-link";

/** Show saved text: marked words as links, plain web addresses linked too. Links open in a new tab and are never trusted. */
export function renderRich(raw: string, className = "underline underline-offset-2"): ReactNode {
  const ps = pieces(raw);
  if (ps.length === 1 && !ps[0].href) return linkify(raw, className);
  return ps.map((p, i) => p.href
    ? <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow ugc" className={className}>{p.text}</a>
    : <span key={i}>{linkify(p.text, className)}</span>);
}
