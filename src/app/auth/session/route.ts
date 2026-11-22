import { NextResponse, type NextRequest } from "next/server";
import { BRAND } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

/**
 * /auth/done sends the login that came in an email link here, and this saves
 * it as the normal login cookie. Supabase checks the tokens are real. Only
 * our own pages may call it.
 */
export async function POST(request: NextRequest) {
  const from = request.headers.get("origin");
  const own = [new URL(request.url).origin, new URL(BRAND.siteUrl).origin];
  if (!from || !own.includes(from)) return NextResponse.json({ ok: false }, { status: 403 });

  const body = await request.json().catch(() => null) as { access_token?: string; refresh_token?: string } | null;
  if (!body?.access_token || !body.refresh_token) return NextResponse.json({ ok: false }, { status: 400 });

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    if (error) return NextResponse.json({ ok: false }, { status: 401 });
  } catch {
    // not a real login (a broken or made-up token)
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  return NextResponse.json({ ok: true });
}
