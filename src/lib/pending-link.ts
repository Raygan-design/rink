import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { authSecret, authSecrets } from "@/lib/auth-secret";

/**
 * "This browser asked for an email link." When sign-up, a resend or Forgot password sends a link, this browser
 * gets a short-lived signed cookie naming the email (a keyed hash of it, never the address itself).
 *
 * Why: the older kind of link carries the login after a `#` and is saved by /auth/session. Without a check,
 * someone could send a victim a link with THEIR OWN login in it, and the victim would end up typing their things
 * into the stranger's account. /auth/session now only saves a login whose email this browser asked a link for.
 * The links in Rink's own email templates (/auth/confirm with a one-time token) don't go through /auth/session,
 * so they still work in any browser or app. Server only.
 */
const NAME = "rink_link";
const HOURS = 2;

const tag = (email: string, secret: string) => createHmac("sha256", `rink-pending-link:${secret}`).update(email.trim().toLowerCase()).digest("base64url").slice(0, 22);

/** The cookie's value after adding this email: "exp.tag1.tag2.tag3" (newest first, at most three). Pure, for tests. */
export function addPending(current: string | undefined, email: string, secret: string, now = Date.now()): string {
  const [expText, ...tags] = (current ?? "").split(".");
  const live = Number(expText) > now ? tags : [];
  const t = tag(email, secret);
  return [now + HOURS * 3_600_000, t, ...live.filter((x) => x !== t)].slice(0, 4).join(".");
}

/** True when the cookie is unexpired and names one of these emails. Pure, for tests. */
export function hasPending(value: string | undefined, emails: (string | null | undefined)[], secrets: string[], now = Date.now()): boolean {
  const [expText, ...tags] = (value ?? "").split(".");
  if (!(Number(expText) > now) || !tags.length) return false;
  for (const e of emails) {
    if (!e) continue;
    for (const s of secrets) {
      const want = Buffer.from(tag(e, s));
      if (tags.some((t) => { const got = Buffer.from(t); return got.length === want.length && timingSafeEqual(got, want); })) return true;
    }
  }
  return false;
}

export async function notePendingLink(email: string) {
  const secret = authSecret();
  if (!secret || !email) return;
  const store = await cookies();
  store.set(NAME, addPending(store.get(NAME)?.value, email, secret), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: HOURS * 3600 });
}

export async function askedForLink(emails: (string | null | undefined)[]): Promise<boolean> {
  return hasPending((await cookies()).get(NAME)?.value, emails, authSecrets());
}
