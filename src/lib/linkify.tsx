import type { ReactNode } from "react";

/** Web addresses typed in a note become links (web addresses only: https://… or www.…). Opens in a new tab; never trusted (nofollow, ugc). */
export function linkify(text: string, className = "underline underline-offset-2"): ReactNode {
  const parts = text.split(/((?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,;:!?)\]])/gi);
  if (parts.length === 1) return text;
  return parts.map((p, i) => i % 2 === 1
    ? <a key={i} href={/^https?:\/\//i.test(p) ? p : `https://${p}`} target="_blank" rel="noopener noreferrer nofollow ugc" className={className}>{p}</a>
    : p);
}
