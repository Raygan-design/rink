import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { PageRow } from "@/lib/types";

/** The logged-in user and their page. Sends people to log in / finish onboarding. */
export const requirePage = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  const { data: page } = await supabase.from("pages").select("*").eq("owner", data.user.id).maybeSingle();
  if (!page) redirect("/onboarding");
  return { supabase, user: data.user, page: page as PageRow };
});
