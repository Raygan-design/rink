import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { BRAND } from "@/lib/brand";

/**
 * Log out. A plain form post, so it works even before the page's scripts have loaded.
 *
 * Why this is its own route and not a server action: the login lives in cookies, and
 * logging out only counts if those cookies are really gone. Here we (1) ask Supabase to
 * end the login, but never let a failure there stop us, then (2) delete every Supabase
 * cookie ourselves, on the answer we send back. The middleware skips this address, so
 * it can't hand the cookies straight back by refreshing the login in the same request.
 */
export async function POST(request: NextRequest) {
  const from = request.headers.get("origin");
  const own = [new URL(request.url).origin, new URL(BRAND.siteUrl).origin];
  const origin = new URL(request.url).origin;
  if (from && !own.includes(from)) return NextResponse.json({ ok: false }, { status: 403 });
  // No Origin header: only let it through when the browser says it is our own site (Sec-Fetch-Site), or, for
  // an older browser that does not send that, when the Referer is ours. Otherwise another site could log people out.
  if (!from) {
    const site = request.headers.get("sec-fetch-site");
    let ours = site === "same-origin";
    if (!site) {
      try { ours = own.includes(new URL(request.headers.get("referer") ?? "").origin); } catch { ours = false; }
    }
    if (!ours) return NextResponse.json({ ok: false }, { status: 403 });
  }

  // "Log out" ends the login on every device (Supabase's default); "Only this device" sends scope=local
  const form = await request.formData().catch(() => null);
  const scope = form?.get("scope") === "local" ? "local" : "global";

  // "Log out and create a new account" brings the picked name along (only a plain name is accepted, never a link)
  const then = String(form?.get("claim") ?? "").toLowerCase();
  const back = /^[a-z0-9._-]{3,30}$/.test(then) ? `/signup?claim=${encodeURIComponent(then)}` : "/";
  const response = NextResponse.redirect(`${origin}${back}`, { status: 303 });
  response.headers.set("cache-control", "no-store");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (url && anon) {
    try {
      const supabase = createServerClient(url, anon, {
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(list) { for (const { name, value, options } of list) response.cookies.set(name, value, options); },
        },
      });
      await supabase.auth.signOut({ scope });
    } catch {
      // the cookies are removed below either way
    }
  }
  for (const c of request.cookies.getAll()) {
    // Only the login cookies go. The "don't ask again on this device for 30 days" cookie (rink_2fa) stays on purpose:
    // it belongs to this device, so logging out and back in on it must not ask for the two-step code again.
    // "Forget trusted devices" in Settings, a password change and turning two-step off still stop it working.
    if (c.name.startsWith("sb-")) response.cookies.set(c.name, "", { maxAge: 0, path: "/" });
  }
  return response;
}
