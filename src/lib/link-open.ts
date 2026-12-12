import { isPendingDeletion } from "@/lib/pending-deletion";
import { isUnsafeByGoogle } from "@/lib/safe-browsing";
import { isBlockedDomain } from "@/lib/safe-url";
import type { createAdmin } from "@/lib/supabase/admin";
import type { LinkRow } from "@/lib/types";

export type LinkState = "not-found" | "paused" | "reported" | "blocked" | "expired";

/**
 * The one place that decides whether a short link may open right now. The plain redirect (/l/slug) and the password
 * form (unlockLink) both use it, so a password can never open a link that is paused, expired, reported, blocked,
 * unsafe or waiting for its owner's account to be deleted. Returns the state page to show, or null when it may open.
 */
export async function linkBlockedState(admin: ReturnType<typeof createAdmin>, link: LinkRow): Promise<LinkState | null> {
  if (link.owner && (await isPendingDeletion(admin, link.owner as string))) return "not-found";
  if (link.locked) return link.disabled_reason === "reported" ? "reported" : "paused";
  if (!link.active) return "paused";
  if (link.expires_at && new Date(link.expires_at).getTime() < Date.now()) return "expired";
  if ((await isBlockedDomain(link.destination)) || (await isUnsafeByGoogle(link.destination))) return "blocked";
  return null;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/**
 * Links made on the landing page with no account have nobody to answer for them, so they stop for one plain page that
 * says where they go before sending the person on. Links made by account owners redirect at once.
 */
export function leavingPage(destination: string, slug: string): string | null {
  let u: URL;
  try { u = new URL(destination); } catch { return null; }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\./, "");
  const shown = destination.length > 120 ? `${destination.slice(0, 117)}…` : destination;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>You are leaving rinkbio.com</title><style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px;box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#14130F;background:#fff}
main{max-width:380px;width:100%;text-align:center}h1{font-size:26px;margin:0 0 8px}p{color:#535862;line-height:1.5;margin:8px 0;overflow-wrap:anywhere}
.host{display:block;margin:18px 0 6px;padding:14px;border-radius:14px;background:#F9FAFB;border:1px solid #E9EAEB;font-weight:700;font-size:18px;color:#14130F;overflow-wrap:anywhere}
.go{display:inline-flex;align-items:center;justify-content:center;min-height:48px;margin-top:18px;padding:0 26px;border-radius:12px;background:#FF5A36;color:#fff;font-weight:600;text-decoration:none;font-size:16px}
.small{font-size:13px;margin-top:22px}.small a{color:#14130F;font-weight:600}
</style></head><body><main><h1>You are leaving rinkbio.com</h1><p>This short link was made without an account, so we haven't checked who made it. It goes to:</p><span class="host">${esc(host)}</span><p style="font-size:13px">${esc(shown)}</p><a class="go" href="${esc(destination)}" rel="noopener noreferrer nofollow">Continue</a><p class="small">Only continue if you trust it. Think it's a scam? <a href="/report?link=${encodeURIComponent(slug)}">Report it</a>.</p></main></body></html>`;
}
