import { LINK_PLATFORMS } from "@/lib/platforms";
import type { Social } from "@/lib/types";
import { isLinkUrl } from "@/lib/utils";

/** How many icons can sit under a name. High on purpose: it only stops runaway lists, not real pages. */
export const MAX_SOCIALS = 30;
/** How many cards a sign-up can start with. */
export const MAX_START_CARDS = 30;

/** What gets saved: only known apps with a real link, at most MAX_SOCIALS. The same app can appear more than once. */
export function cleanSocials(list: unknown): Social[] {
  if (!Array.isArray(list)) return [];
  const known = new Set(LINK_PLATFORMS.map((p) => p.key));
  const out: Social[] = [];
  for (const x of list) {
    if (!x || typeof x !== "object") continue;
    const s = x as Record<string, unknown>;
    if (typeof s.platform !== "string" || !known.has(s.platform) || typeof s.url !== "string" || !isLinkUrl(s.url)) continue;
    out.push({ platform: s.platform, url: s.url });
    if (out.length >= MAX_SOCIALS) break;
  }
  return out;
}
