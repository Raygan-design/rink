import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { USER_HEADER } from "@/lib/supabase/middleware";
import type { PageRow } from "@/lib/types";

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

/** The logged-in user and their page. Sends people to log in / finish onboarding. */
export const requirePage = cache(async () => {
  const supabase = await createClient();
  const user = await currentUser(supabase);
  if (!user) redirect("/login?error=expired");
  const { data: page } = await supabase.from("pages").select("*").eq("owner", user.id).maybeSingle();
  if (!page) redirect("/onboarding");
  return { supabase, user, page: page as PageRow };
});
