import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * The verified user, handed from the middleware to the screen so the screen
 * doesn't ask Supabase a second time (that second trip was most of the wait
 * after every tap). Anything a visitor sends under this name is thrown away.
 */
export const USER_HEADER = "x-rink-user";

/** Refreshes the auth cookie on every request and returns the current user. */
export async function updateSession(request: NextRequest) {
  // never trust this header from outside
  request.headers.delete(USER_HEADER);
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { response, user: null, configured: false, mfaPending: false };

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  // two-step login: an account with an authenticator app is only let in once this login has passed it
  let mfaPending = false;
  if (data.user && (data.user.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified")) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    mfaPending = aal?.currentLevel !== "aal2";
  }
  if (data.user) {
    // pass the checked user on to the screen, keeping any refreshed cookies
    const headers = new Headers(request.headers);
    headers.set(USER_HEADER, encodeURIComponent(JSON.stringify(data.user)));
    const next = NextResponse.next({ request: { headers } });
    for (const c of response.cookies.getAll()) next.cookies.set(c);
    response = next;
  }
  return { response, user: data.user, configured: true, mfaPending };
}
