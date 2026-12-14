import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED = ["/dashboard", "/onboarding"];
/** Needs the two-step code as well, when the account has it switched on. */
const TWO_STEP = [...PROTECTED, "/welcome", "/reset-password"]; // a reset link must not get round the code
const AUTH_ONLY = ["/login", "/signup", "/forgot-password"];

export async function middleware(request: NextRequest) {
  // A confirmation / reset link that lands on the home page with ?code=...
  // (e.g. when the redirect allow-list didn't match) still gets finished.
  const code = request.nextUrl.searchParams.get("code");
  // only a real login code: a long run of letters, numbers, dashes (a campaign link like /?code=SAVE10 is left alone)
  if (code && request.nextUrl.pathname === "/" && /^[A-Za-z0-9_-]{20,}$/.test(code)) {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.search = `?code=${encodeURIComponent(code)}&next=/onboarding`;
    return NextResponse.redirect(url);
  }

  // logging out clears the login itself; refreshing it here could hand the cookies straight back
  if (request.nextUrl.pathname === "/auth/signout") return NextResponse.next();

  const { response, user, configured, mfaPending } = await updateSession(request);
  if (!configured) return response;

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  if (user && mfaPending && TWO_STEP.some((p) => path === p || path.startsWith(p + "/"))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login/verify";
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  // someone who typed a name to claim on the landing page, but is already logged in: show them who they are
  // logged in as (and the choice), instead of dropping them into that account without a word
  const claiming = path === "/signup" && /^[a-z0-9._-]{3,30}$/.test((request.nextUrl.searchParams.get("claim") ?? "").toLowerCase());
  if (user && AUTH_ONLY.includes(path) && !claiming) {
    const url = request.nextUrl.clone();
    // already logged in: a safe ?next= is followed
    const next = request.nextUrl.searchParams.get("next");
    const target = next ? safeNext(next) : "/dashboard";
    const q = target.indexOf("?");
    url.pathname = q < 0 ? target : target.slice(0, q);
    url.search = q < 0 ? "" : target.slice(q);
    return NextResponse.redirect(url);
  }
  // after logging out, the Back button must not show a saved copy of the dashboard (or setup): always ask the server again
  if (isProtected) response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Skip static files and short-link redirects (they must stay fast).
  // the dashboard and setup pages are always checked, whatever the path ends in (a path ending .png must not skip the login check)
  matcher: ["/dashboard/:path*", "/onboarding/:path*", "/((?!_next/static|_next/image|favicon.ico|l/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
