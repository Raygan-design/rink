import { NextResponse, type NextRequest } from "next/server";
import { BRAND } from "@/lib/brand";
import { askedForLink } from "@/lib/pending-link";
import { linkClient } from "@/lib/supabase/links";
import { createClient } from "@/lib/supabase/server";

/**
 * /auth/done sends the login that came in an email link here, and this saves
 * it as the normal login cookie. Supabase checks the tokens are real. Only
 * our own pages may call it.
 *
 * It only saves a login for an email THIS browser asked a link for (lib/pending-link). Otherwise anyone could
 * send a link holding their own login and have someone else work inside the wrong account without noticing.
 * Rink's own email templates use /auth/confirm instead, which works in any browser.
 */
export async function POST(request: NextRequest) {
  const from = request.headers.get("origin");
  const own = [new URL(request.url).origin, new URL(BRAND.siteUrl).origin];
  if (!from || !own.includes(from)) return NextResponse.json({ ok: false }, { status: 403 });

  const body = await request.json().catch(() => null) as { access_token?: string; refresh_token?: string } | null;
  if (!body?.access_token || !body.refresh_token) return NextResponse.json({ ok: false }, { status: 400 });

  try {
    // check the login is real and whose it is, before saving anything
    const { data: who, error: bad } = await linkClient().auth.getUser(body.access_token);
    if (bad || !who.user) return NextResponse.json({ ok: false }, { status: 401 });
    if (!(await askedForLink([who.user.email, who.user.new_email]))) return NextResponse.json({ ok: false, reason: "browser" }, { status: 409 });
    const supabase = await createClient();
    const { error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    if (error) return NextResponse.json({ ok: false }, { status: 401 });
  } catch {
    // not a real login (a broken or made-up token)
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}
