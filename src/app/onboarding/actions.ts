"use server";

import { redirect } from "next/navigation";
import { tooMany } from "@/lib/auth-limit";
import { guessTitle } from "@/lib/blocks";
import { BRAND, RESERVED_USERNAMES } from "@/lib/brand";
import { insertShortLink } from "@/lib/links";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Social, Theme } from "@/lib/types";
import { checkTheme } from "@/lib/theme-check";
import { cleanSocials, MAX_START_CARDS } from "@/lib/socials";
import { isHttpUrl, normaliseUrl } from "@/lib/utils";

const USERNAME = /^[a-z0-9_.-]{3,30}$/;
/** a name that makes a bad link: no letter or number, starts or ends with a dot, dash or underscore, or ends like a file ("icon.svg") */
const BAD_NAME = /^[._-]|[._-]$|^[^a-z0-9]+$|\.(svg|png|jpe?g|gif|webp|ico|txt|xml|json|webmanifest|js|css|html?)$/;

export async function checkUsername(raw: string): Promise<{ ok: boolean; reason?: string }> {
  if (await tooMany("username", 150)) return { ok: false, reason: "Too many checks. Please wait a minute." };
  const name = raw.trim().toLowerCase();
  if (!USERNAME.test(name)) return { ok: false, reason: "Use 3 to 30 letters, numbers, dots, dashes or underscores." };
  if (BAD_NAME.test(name)) return { ok: false, reason: "Start and end with a letter or number, and don’t end like a file name (like .png)." };
  if (RESERVED_USERNAMES.has(name)) return { ok: false, reason: "That name is reserved." };
  if (!hasAdmin()) return { ok: true };
  const { data } = await createAdmin().from("pages").select("id").eq("username", name).maybeSingle();
  if (data) return { ok: false, reason: `${BRAND.host}/${name} is already taken.` };
  // a name someone gave up is kept (22 days after a change of link, 7 after a deleted account) for them (everyone else is told it is taken)
  const { data: held } = await createAdmin().from("retired_usernames").select("owner").eq("username", name).gt("held_until", new Date().toISOString()).maybeSingle();
  if (held) {
    const { data: auth } = await (await createClient()).auth.getUser();
    if (held.owner !== auth.user?.id) return { ok: false, reason: `${BRAND.host}/${name} was used recently and is kept for its owner for a while.` };
  }
  return { ok: true };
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

  // a second tab (or an old one) after the page was already made: just go to it
  const { data: already } = await supabase.from("pages").select("id").eq("owner", user.id).maybeSingle();
  if (already) redirect("/dashboard");

  const username = input.username.trim().toLowerCase();
  const check = await checkUsername(username);
  if (!check.ok) return { error: check.reason ?? "Pick a different link name." };

  // say so up front when a link or icon can't be saved, instead of leaving it out without a word
  for (const l of input.links.slice(0, MAX_START_CARDS)) {
    if (!isHttpUrl(normaliseUrl(l.url))) return { error: `One of your links doesn't look right (${l.title || l.url}). Go back and check it.` };
  }
  const socials = cleanSocials(input.socials ?? []);
  if (socials.length < (input.socials ?? []).length) return { error: "One of your icons doesn't look right. Go back and check the usernames." };

  const checked = checkTheme(input.theme);
  if ("error" in checked) return { error: checked.error };

  const { data: page, error } = await supabase
    .from("pages")
    .insert({
      owner: user.id,
      username,
      display_name: input.display_name.trim().slice(0, 60) || username,
      bio: input.bio.trim().slice(0, 160),
      layout: "list",
      use_case: input.use_case || null,
      theme: checked.theme,
      socials,
    })
    .select()
    .single();
  if (error || !page) {
    return { error: error?.code === "23505" || /username_reserved/.test(error?.message ?? "") ? "Someone just took that link name. Try another." : "We couldn't create your page. Please try again." };
  }

  let position = 0;
  let skipped = 0;
  for (const l of input.links.slice(0, MAX_START_CARDS)) {
    const destination = normaliseUrl(l.url);
    if (!isHttpUrl(destination)) continue;
    const title = l.title.trim().slice(0, 80) || guessTitle(destination) || destination;
    const { link } = await insertShortLink(supabase, user.id, { title, destination });
    if (!link) { skipped++; continue; }
    const { error: blockError } = await supabase.from("blocks").insert({
      page_id: page.id, kind: "link", size: "w", position: position++, link_id: link.id, data: { title },
    });
    if (blockError) skipped++;
  }

  // A "you're live" moment with the next steps, then the editor.
  redirect(skipped ? `/dashboard?welcome=1&skipped=${skipped}` : "/dashboard?welcome=1");
}
