import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Changing email is one sitting. When someone sends the code, this browser gets a
 * short-lived signed cookie that says "this account, this new email, started just now".
 * The code is only accepted while that cookie is there. So a change that was started
 * earlier (an old link, a closed tab, another day) can never be finished by a code
 * alone: they tap Change and start again, with their password.
 * (Server-only helpers. Not a "use server" file, so it can export plain functions.)
 */
const NAME = "rink_email_change";
export const EMAIL_CHANGE_MINUTES = 15;

const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "rink";
const sign = (userId: string, email: string, exp: number) =>
  createHmac("sha256", secret()).update(`${userId}|${email.toLowerCase()}|${exp}`).digest("base64url");

export async function startEmailChange(userId: string, email: string) {
  const exp = Date.now() + EMAIL_CHANGE_MINUTES * 60_000;
  (await cookies()).set(NAME, `${exp}.${sign(userId, email, exp)}`, {
    httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: EMAIL_CHANGE_MINUTES * 60,
  });
}

/** True only for this account's change to this email, started in this browser in the last 15 minutes. */
export async function emailChangeStartedHere(userId: string, email: string) {
  const value = (await cookies()).get(NAME)?.value ?? "";
  const [expText, sig = ""] = value.split(".");
  const exp = Number(expText);
  if (!exp || exp < Date.now()) return false;
  const want = Buffer.from(sign(userId, email, exp)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function endEmailChange() {
  (await cookies()).delete(NAME);
}
