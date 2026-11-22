import { NextResponse, type NextRequest } from "next/server";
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
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
    // an old link opened in another browser: Supabase may have done the change already
    return NextResponse.redirect(`${origin}/auth/done?next=${encodeURIComponent(next)}&error=other_browser`);
  }
  return NextResponse.redirect(`${origin}/auth/done${search}`);
}
