import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

/**
 * Google sign-in and email links land here.
 *
 * With `?code=` (Google, and older "same browser only" email links) the code
 * is swapped for a login here. Anything else, like the newer email links that
 * carry the login after a `#`, goes on to /auth/done, a page that can read the
 * part after `#` (a server never sees it; the browser keeps it on the redirect).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin, search } = new URL(request.url);
  const code = searchParams.get("code");
  const raw = searchParams.get("next") ?? "/dashboard";
  const next = safeNext(raw);

  // the person cancelled on Google's page (or Google said no): say that, not "this link expired"
  if (!code && searchParams.get("error") && !searchParams.get("token_hash")) {
    // cancelled from the sign-up screen: go back to sign-up with the chosen name still there
    const claim = next.startsWith("/onboarding") ? new URL(next, origin).searchParams.get("claim") : null;
    if (claim && /^[a-z0-9._-]{3,30}$/i.test(claim)) {
      return NextResponse.redirect(`${origin}/signup?claim=${encodeURIComponent(claim.toLowerCase())}&error=cancelled`);
    }
    const keep = raw !== "/dashboard" ? `&next=${encodeURIComponent(next)}` : "";
    return NextResponse.redirect(`${origin}/login?error=${searchParams.get("error") === "access_denied" ? "cancelled" : "google"}${keep}`);
  }

  if (code) {
    let failed = false;
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      failed = Boolean(error);
    } catch { return NextResponse.redirect(`${origin}/login?error=link`); }
    if (!failed) return NextResponse.redirect(`${origin}${next}`);
    // an old link opened in another browser: Supabase may have done the change already
    return NextResponse.redirect(`${origin}/auth/done?next=${encodeURIComponent(next)}&error=other_browser`);
  }
  return NextResponse.redirect(`${origin}/auth/done${search}`);
}
