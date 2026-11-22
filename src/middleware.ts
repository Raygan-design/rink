import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

const PROTECTED = ["/dashboard", "/onboarding"];
const AUTH_ONLY = ["/login", "/signup", "/forgot-password"];

export async function middleware(request: NextRequest) {
  // A confirmation / reset link that lands on the home page with ?code=...
  // (e.g. when the redirect allow-list didn't match) still gets finished.
  const code = request.nextUrl.searchParams.get("code");
  if (code && request.nextUrl.pathname === "/") {
    const url = request.nextUrl.clone();
    url.pathname = "/auth/callback";
    url.search = `?code=${encodeURIComponent(code)}&next=/onboarding`;
    return NextResponse.redirect(url);
  }

  // logging out clears the login itself; refreshing it here could hand the cookies straight back
  if (request.nextUrl.pathname === "/auth/signout") return NextResponse.next();

  const { response, user, configured } = await updateSession(request);
  if (!configured) return response;

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (!user && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }
  if (user && AUTH_ONLY.includes(path)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Skip static files and short-link redirects (they must stay fast).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|l/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
