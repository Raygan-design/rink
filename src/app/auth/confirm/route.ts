import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * Links in our emails land here: change email, confirm sign-up, reset password.
 * The link carries a one-time token that is checked on the server, so it works
 * in any browser or app (Gmail's own browser, another phone). The older links
 * through /auth/callback only worked in the same browser that asked for them.
 */
const TYPES: EmailOtpType[] = ["signup", "invite", "magiclink", "recovery", "email_change", "email"];

/** A failed link: a reset link goes back to "ask for a new one", the rest to the log in page. */
const failed = (origin: string, type: string | null) => NextResponse.redirect(`${origin}${type === "recovery" ? "/forgot-password?expired=1" : "/login?error=link"}`, { status: 303 });

async function finish(origin: string, tokenHash: string | null, type: EmailOtpType | null, raw: string) {
  const safe = safeNext(raw, "");
  const next = safe || (type === "recovery" ? "/reset-password" : type === "email_change" ? "/dashboard/settings?changed=email" : "/dashboard");

  if (tokenHash && type && TYPES.includes(type)) {
    let res: Awaited<ReturnType<Awaited<ReturnType<typeof createClient>>["auth"]["verifyOtp"]>>;
    try {
      const supabase = await createClient();
      res = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    } catch { return failed(origin, type); }
    const { data, error } = res;
    if (!error) {
      // "Secure email change" sends a link to the old AND the new email. Opening the first one
      // is accepted but changes nothing yet (no login comes back), so don't say "changed".
      if (type === "email_change" && !data?.session) return NextResponse.redirect(`${origin}/dashboard/settings?changed=half`, { status: 303 });
      return NextResponse.redirect(`${origin}${next}`, { status: 303 });
    }
    // with "Secure email change" on, the first of the two links only half-finishes it
    if (type === "email_change" && /confirm.*other|both/i.test(error.message)) {
      return NextResponse.redirect(`${origin}/dashboard/settings?changed=half`, { status: 303 });
    }
  }
  return failed(origin, type);
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const raw = searchParams.get("next") ?? "";
  // A reset link is one-use, and mail scanners and link previews open every link in an email with a plain GET.
  // So opening it only shows a "Continue" page; the token is used when the person presses the button (a POST below).
  if (type === "recovery" && tokenHash) {
    const to = new URL(`${origin}/auth/continue`);
    to.searchParams.set("token_hash", tokenHash);
    to.searchParams.set("type", "recovery");
    if (raw) to.searchParams.set("next", raw);
    return NextResponse.redirect(to, { status: 303 });
  }
  return finish(origin, tokenHash, type, raw);
}

/** The "Continue" button on /auth/continue. Only reset links need it (see GET). */
export async function POST(request: NextRequest) {
  const { origin } = new URL(request.url);
  const from = request.headers.get("origin");
  if (from && from !== origin) return NextResponse.json({ ok: false }, { status: 403 });
  const form = await request.formData().catch(() => null);
  const tokenHash = String(form?.get("token_hash") ?? "") || null;
  const type = String(form?.get("type") ?? "") as EmailOtpType;
  // only a reset link is finished this way
  if (type !== "recovery") return failed(origin, null);
  return finish(origin, tokenHash, type, String(form?.get("next") ?? ""));
}
