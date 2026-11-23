import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isTrusted, TRUST_COOKIE } from "@/lib/trusted-device";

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
  const factorIds = (data.user?.factors ?? []).filter((f) => f.factor_type === "totp" && f.status === "verified").map((f) => f.id);
  if (data.user && factorIds.length) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    mfaPending = aal?.currentLevel !== "aal2";
    // a device that already passed the code in the last 30 days (and asked not to be asked again) goes straight in
    if (mfaPending && (await isTrusted(request.cookies.get(TRUST_COOKIE)?.value, data.user.id, factorIds))) mfaPending = false;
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
