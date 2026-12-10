import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { verifiedFactorIds } from "@/lib/supabase/two-step";
import { isTrusted, makeTrust, TRUST_COOKIE, TRUST_DAYS, trustEpochOf } from "@/lib/trusted-device";

/**
 * "Forget every trusted device": moves the account's trust epoch to now, so every "don't ask again" cookie made
 * before stops working (they are asked for the two-step code next time). Done after a password change or reset,
 * and by "Forget trusted devices" in Settings. The epoch lives in app_metadata, which only the server can write.
 *
 * `keepThisDevice`: the browser doing it keeps a fresh cookie if it had a valid one, so the person who just changed
 * their password is not asked for a code on the very next tap. Server only.
 */
export async function forgetTrustedDevices(user: User, keepThisDevice = true): Promise<boolean> {
  if (!hasAdmin()) return false;
  const store = await cookies();
  const factorIds = verifiedFactorIds(user);
  const mine = store.get(TRUST_COOKIE)?.value;
  const keep = keepThisDevice && factorIds.length > 0 && (await isTrusted(mine, user.id, factorIds, trustEpochOf(user)));
  const now = Date.now();
  const { error } = await createAdmin().auth.admin.updateUserById(user.id, { app_metadata: { ...(user.app_metadata ?? {}), trust_epoch: now } });
  if (error) { console.error("[trust] could not reset trusted devices:", error.message); return false; }
  if (keep) {
    // the old cookie's day count is not known here: a 1-day backup-code cookie becomes a 1-day one again, anything else 30
    const days = /_/.test(mine ?? "") && Number(mine!.split(".")[2].split("_")[0]) - Number(mine!.split(".")[2].split("_")[1]) <= 86400_000 ? 1 : TRUST_DAYS;
    const value = await makeTrust(user.id, factorIds[0], days, now);
    if (value) store.set(TRUST_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: days * 86400 });
  }
  return true;
}
