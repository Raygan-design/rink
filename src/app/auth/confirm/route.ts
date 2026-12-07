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

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const raw = searchParams.get("next") ?? "";
  const safe = safeNext(raw, "");
  const next = safe || (type === "recovery" ? "/reset-password" : type === "email_change" ? "/dashboard/settings?changed=email" : "/dashboard");

  if (tokenHash && type && TYPES.includes(type)) {
    let res: Awaited<ReturnType<Awaited<ReturnType<typeof createClient>>["auth"]["verifyOtp"]>>;
    try {
      const supabase = await createClient();
      res = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    } catch { return NextResponse.redirect(`${origin}/login?error=link`); }
    const { data, error } = res;
    if (!error) {
      // "Secure email change" sends a link to the old AND the new email. Opening the first one
      // is accepted but changes nothing yet (no login comes back), so don't say "changed".
      if (type === "email_change" && !data?.session) return NextResponse.redirect(`${origin}/dashboard/settings?changed=half`);
      return NextResponse.redirect(`${origin}${next}`);
    }
    // with "Secure email change" on, the first of the two links only half-finishes it
    if (type === "email_change" && /confirm.*other|both/i.test(error.message)) {
      return NextResponse.redirect(`${origin}/dashboard/settings?changed=half`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=link`);
}
