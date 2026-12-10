import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { USER_HEADER } from "@/lib/supabase/middleware";
import { twoStepPending } from "@/lib/supabase/two-step";
import { TRUST_COOKIE } from "@/lib/trusted-device";
import type { PageRow } from "@/lib/types";
import { timed } from "@/lib/timing";

/**
 * The user the middleware already checked on this request (it strips any copy
 * a visitor sends). Falls back to asking Supabase when it isn't there.
 */
async function currentUser(supabase: Awaited<ReturnType<typeof createClient>>): Promise<User | null> {
  const passed = (await headers()).get(USER_HEADER);
  if (passed) {
    try { return JSON.parse(decodeURIComponent(passed)) as User; } catch { /* ask instead */ }
  }
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/**
 * The logged-in user and their page. Sends people to log in / finish onboarding.
 *
 * Two-step login is checked here too, not only in the middleware: every dashboard screen and server action goes
 * through this, so a login that has only passed the password (and has no valid "don't ask again" cookie) is sent
 * to the code screen instead of being let in.
 *
 * Not done on purpose: the database itself does not insist on the code (row level security). A password-only login
 * can still read its OWN rows straight from Supabase. Making the database insist would be, for each table, a
 * RESTRICTIVE policy like the one below. It was left out because one mistake there locks every user out, and
 * "don't ask again on this device" logins (which never reach aal2) would be refused by the database. For the owner
 * to review, not to run as is:
 *
 *   create policy "two-step passed" on public.pages as restrictive for all to authenticated
 *     using (
 *       (auth.jwt() ->> 'aal') = 'aal2'
 *       or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
 *     );
 */
export const requirePage = cache(async () => {
  const t0 = Date.now();
  const supabase = await createClient();
  const user = await timed("rp.user", currentUser(supabase));
  if (!user) redirect("/login?error=expired");
  if (await timed("rp.twostep", twoStepPending(supabase, user, (await cookies()).get(TRUST_COOKIE)?.value))) redirect("/login/verify");
  const { data: page } = await timed("rp.page", supabase.from("pages").select("*").eq("owner", user.id).maybeSingle());
  console.log(`[timing] requirePage total ${Date.now() - t0}ms`);
  if (!page) redirect("/onboarding");
  return { supabase, user, page: page as PageRow };
});
