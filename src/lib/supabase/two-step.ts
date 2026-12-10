import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isTrusted, trustEpochOf } from "@/lib/trusted-device";

/** The account's switched-on authenticator apps. */
export const verifiedFactorIds = (user: Pick<User, "factors"> | null | undefined) =>
  (user?.factors ?? []).filter((f) => f.factor_type === "totp" && f.status === "verified").map((f) => f.id);

/**
 * True when this login still owes the two-step code: the account has an authenticator app, this login has not
 * passed it (Supabase calls that "aal2"), and the browser has no valid "don't ask again" cookie.
 * Used by the middleware AND by every dashboard screen and action (requirePage), so a request that slips past the
 * middleware (a server action posted to another address, say) is still refused. Can't tell: assumes it is owed.
 */
export async function twoStepPending(supabase: SupabaseClient, user: User, trustCookie: string | undefined, timeoutMs = 5000): Promise<boolean> {
  const factorIds = verifiedFactorIds(user);
  if (!factorIds.length) return false;
  const aal = await Promise.race([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then((r) => r.data).catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
  ]);
  if (aal?.currentLevel === "aal2") return false;
  return !(await isTrusted(trustCookie, user.id, factorIds, trustEpochOf(user)));
}
