"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guessTitle } from "@/lib/blocks";
import { insertShortLink } from "@/lib/links";
import { assertDestination } from "@/lib/safe-url";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { withDone } from "@/lib/done";
import { hashPassword } from "@/lib/password";
import { friendlyDbError, getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { PLATFORMS } from "@/lib/presets";
import { requirePage } from "@/lib/session";
import { isHttpUrl, normaliseUrl } from "@/lib/utils";

// Editing the page itself lives in editor-actions.ts. This file is for the
// Short links and Bio links screens.

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
/** Back to a screen after an action: with the error if there was one, or a "done" notice (key in src/lib/done.ts). */
const done = (path: string, error?: string, ok?: string): never => {
  revalidatePath("/dashboard", "layout");
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : ok ? withDone(path, ok) : path);
};

// ───────────────────────── short links
export async function createShortLink(formData: FormData) {
  const { supabase, user } = await requirePage();
  const destination = normaliseUrl(str(formData, "destination"));
  if (!isHttpUrl(destination)) return done("/dashboard/links", "That link isn't valid.");
  const slug = str(formData, "slug");
  if (slug && !/^[a-z0-9_-]{1,40}$/i.test(slug)) return done("/dashboard/links", "Use letters, numbers, dashes or underscores for the short name.");
  const expires = str(formData, "expires_at");
  const password = str(formData, "password");
  if ((expires || password) && !PLAN_LIMITS[await getPlan(supabase, user.id)].linkProtection) {
    return done("/dashboard/links", "Passwords and expiry dates on short links are on the Starter plan and above.");
  }
  const { link, error } = await insertShortLink(supabase, user.id, {
    // "Name it" is optional: without it the link is named after its website (renamable from its ••• menu)
    title: (str(formData, "title") || guessTitle(destination) || destination).slice(0, 80),
    destination,
    slug: slug || undefined,
    expires_at: expires ? new Date(expires).toISOString() : null,
    password_hash: password ? hashPassword(password) : null,
  });
  if (error || !link) return done("/dashboard/links", error ?? "Couldn't make that link. Please try again.");
  // the Links screen shows "Your short link is ready" with a Copy button for this one
  revalidatePath("/dashboard", "layout");
  redirect(`/dashboard/links?new=${encodeURIComponent(link.slug)}`);
}

/**
 * Is this ending free? Endings are shared by everyone (rinkbio.com/l/<ending>), so every
 * account's links count. Only a yes/no comes back, never whose link it is.
 */
export async function checkEnding(raw: string, exceptId?: string): Promise<{ state: "free" | "taken" | "bad" | "unknown" }> {
  await requirePage();
  const slug = String(raw ?? "").trim().toLowerCase();
  if (!/^[a-z0-9_-]{1,40}$/.test(slug)) return { state: "bad" };
  if (!hasAdmin()) return { state: "unknown" };
  const { data, error } = await createAdmin().from("links").select("id").eq("slug", slug).limit(1);
  if (error) return { state: "unknown" };
  const hit = data?.[0]?.id as string | undefined;
  return { state: hit && hit !== exceptId ? "taken" : "free" };
}

/** Edit a short link: its name, where it goes, and its ending. Old copies of the old ending stop working. */
export async function updateLink(formData: FormData) {
  const { supabase, user } = await requirePage();
  const id = str(formData, "id");
  const patch: Record<string, string> = {};
  const title = str(formData, "title").slice(0, 80);
  if (title) patch.title = title;
  const destination = normaliseUrl(str(formData, "destination"));
  if (destination) {
    if (!isHttpUrl(destination)) return done("/dashboard/links", "That link isn't valid.");
    const unsafe = await assertDestination(destination, { email: true });
    if (unsafe) return done("/dashboard/links", unsafe);
    patch.destination = destination;
  }
  const slug = str(formData, "slug").toLowerCase();
  if (slug) {
    if (!/^[a-z0-9_-]{1,40}$/.test(slug)) return done("/dashboard/links", "Use letters, numbers, dashes or underscores for the short name.");
    patch.slug = slug;
  }
  if (!Object.keys(patch).length) return done("/dashboard/links");
  const { error } = await supabase.from("links").update(patch).eq("id", id).eq("owner", user.id);
  if (error) return done("/dashboard/links", error.code === "23505" ? "That short link name is already taken." : friendlyDbError(error.message) ?? error.message);
  done("/dashboard/links", undefined, "link-saved");
}

export async function toggleLink(formData: FormData) {
  const { supabase } = await requirePage();
  const { error } = await supabase.from("links").update({ active: str(formData, "active") === "true" }).eq("id", str(formData, "id"));
  // one card's Insights sends you back there; anything else goes to Links
  const back = str(formData, "back");
  done(/^\/dashboard\/analytics\/[\w-]+$/.test(back) ? back : "/dashboard/links", error ? friendlyDbError(error.message) ?? error.message : undefined, str(formData, "active") === "true" ? "link-on" : "link-off");
}

export async function renameLink(formData: FormData) {
  const { supabase } = await requirePage();
  const title = str(formData, "title").slice(0, 80);
  // the link's own page sends you back to it; the list goes to Links
  const back = str(formData, "back");
  const to = /^\/dashboard\/analytics\/[\w-]+$/.test(back) ? back : "/dashboard/links";
  if (!title) return done(to, "Give the link a name.");
  const { error } = await supabase.from("links").update({ title }).eq("id", str(formData, "id"));
  done(to, error ? friendlyDbError(error.message) ?? error.message : undefined, "link-renamed");
}

export async function deleteLink(formData: FormData) {
  const { supabase } = await requirePage();
  const { error } = await supabase.from("links").delete().eq("id", str(formData, "id"));
  done("/dashboard/links", error ? friendlyDbError(error.message) ?? error.message : undefined, "link-deleted");
}

// ───────────────────────── bio links
export async function createBioLink(formData: FormData) {
  const { supabase, page, user } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const cap = PLAN_LIMITS[plan].bioLinks;
  if (cap !== null) {
    const { count } = await supabase.from("bio_links").select("id", { count: "exact", head: true }).eq("page_id", page.id);
    if ((count ?? 0) >= cap) return done("/dashboard/bio-links", friendlyDbError("plan_limit:bio_links", plan) ?? "You've reached your bio link limit.");
  }
  const platform = PLATFORMS.find((p) => p.key === str(formData, "platform"));
  if (!platform) return done("/dashboard/bio-links", "Pick a place.");
  const label = str(formData, "label").slice(0, 40) || platform.label;
  let tag = platform.tag;
  // a second "Instagram" (e.g. story vs bio) gets its own tag
  const { data: existing } = await supabase.from("bio_links").select("tag").eq("page_id", page.id);
  const taken = new Set((existing ?? []).map((e) => e.tag));
  for (let n = 2; taken.has(tag) && n < 20; n++) tag = `${platform.tag}${n}`;
  const { error } = await supabase.from("bio_links").insert({ page_id: page.id, platform: platform.key, label, tag });
  done("/dashboard/bio-links", error ? friendlyDbError(error.message, plan) ?? error.message : undefined, "place-added");
}

export async function deleteBioLink(formData: FormData) {
  const { supabase } = await requirePage();
  const { error } = await supabase.from("bio_links").delete().eq("id", str(formData, "id"));
  done("/dashboard/bio-links", error ? friendlyDbError(error.message) ?? error.message : undefined, "place-removed");
}
