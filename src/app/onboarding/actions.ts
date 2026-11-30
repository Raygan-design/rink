"use server";

import { redirect } from "next/navigation";
import { guessTitle } from "@/lib/blocks";
import { BRAND, RESERVED_USERNAMES } from "@/lib/brand";
import { insertShortLink } from "@/lib/links";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Social, Theme } from "@/lib/types";
import { cleanSocials, MAX_START_CARDS } from "@/lib/socials";
import { isHttpUrl, normaliseUrl } from "@/lib/utils";

const USERNAME = /^[a-z0-9_.-]{3,30}$/;

export async function checkUsername(raw: string): Promise<{ ok: boolean; reason?: string }> {
  const name = raw.trim().toLowerCase();
  if (!USERNAME.test(name)) return { ok: false, reason: "Use 3 to 30 letters, numbers, dots, dashes or underscores." };
  if (RESERVED_USERNAMES.has(name)) return { ok: false, reason: "That name is reserved." };
  if (!hasAdmin()) return { ok: true };
  const { data } = await createAdmin().from("pages").select("id").eq("username", name).maybeSingle();
  return data ? { ok: false, reason: `${BRAND.host}/${name} is already taken.` } : { ok: true };
}

export interface OnboardingInput {
  username: string;
  display_name: string;
  bio: string;
  use_case: string;
  /** not a choice any more: every new page is a List (an older client may still send "bento" or "featured") */
  layout?: string;
  theme: Theme;
  links: { title: string; url: string }[];
  /** profiles shown as small icons under the name instead of cards */
  socials?: Social[];
}

export async function completeOnboarding(input: OnboardingInput): Promise<{ error: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");

  const username = input.username.trim().toLowerCase();
  const check = await checkUsername(username);
  if (!check.ok) return { error: check.reason ?? "Pick a different link name." };

  const { data: page, error } = await supabase
    .from("pages")
    .insert({
      owner: user.id,
      username,
      display_name: input.display_name.trim().slice(0, 60) || username,
      bio: input.bio.trim().slice(0, 160),
      layout: "list",
      use_case: input.use_case || null,
      theme: input.theme,
      socials: cleanSocials(input.socials ?? []),
    })
    .select()
    .single();
  if (error || !page) {
    return { error: error?.code === "23505" ? "Someone just took that link name. Try another." : (error?.message ?? "Couldn't create your page.") };
  }

  let position = 0;
  for (const l of input.links.slice(0, MAX_START_CARDS)) {
    const destination = normaliseUrl(l.url);
    if (!isHttpUrl(destination)) continue;
    const title = l.title.trim().slice(0, 80) || guessTitle(destination) || destination;
    const { link } = await insertShortLink(supabase, user.id, { title, destination });
    if (!link) continue;
    await supabase.from("blocks").insert({
      page_id: page.id, kind: "link", size: "w", position: position++, link_id: link.id, data: { title },
    });
  }

  // A "you're live" moment with the next steps, then the editor.
  redirect("/dashboard?welcome=1");
}
