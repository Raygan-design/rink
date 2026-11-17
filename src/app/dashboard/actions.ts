"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { insertShortLink } from "@/lib/links";
import { hashPassword } from "@/lib/password";
import { PLATFORMS } from "@/lib/presets";
import { requirePage } from "@/lib/session";
import { isHttpUrl, normaliseUrl } from "@/lib/utils";

// Editing the page itself lives in editor-actions.ts. This file is for the
// Short links and Bio links screens.

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const done = (path: string, error?: string): never => {
  revalidatePath("/dashboard", "layout");
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : path);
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
  const { error } = await insertShortLink(supabase, user.id, {
    title: str(formData, "title").slice(0, 80) || destination,
    destination,
    slug: slug || undefined,
    expires_at: expires ? new Date(expires).toISOString() : null,
    password_hash: password ? hashPassword(password) : null,
  });
  done("/dashboard/links", error);
}

export async function toggleLink(formData: FormData) {
  const { supabase } = await requirePage();
  await supabase.from("links").update({ active: str(formData, "active") === "true" }).eq("id", str(formData, "id"));
  done("/dashboard/links");
}

export async function deleteLink(formData: FormData) {
  const { supabase } = await requirePage();
  await supabase.from("links").delete().eq("id", str(formData, "id"));
  done("/dashboard/links");
}

// ───────────────────────── bio links
export async function createBioLink(formData: FormData) {
  const { supabase, page } = await requirePage();
  const platform = PLATFORMS.find((p) => p.key === str(formData, "platform"));
  if (!platform) return done("/dashboard/bio-links", "Pick a place.");
  const label = str(formData, "label").slice(0, 40) || platform.label;
  let tag = platform.tag;
  // a second "Instagram" (e.g. story vs bio) gets its own tag
  const { data: existing } = await supabase.from("bio_links").select("tag").eq("page_id", page.id);
  const taken = new Set((existing ?? []).map((e) => e.tag));
  for (let n = 2; taken.has(tag) && n < 20; n++) tag = `${platform.tag}${n}`;
  await supabase.from("bio_links").insert({ page_id: page.id, platform: platform.key, label, tag });
  done("/dashboard/bio-links");
}

export async function deleteBioLink(formData: FormData) {
  const { supabase } = await requirePage();
  await supabase.from("bio_links").delete().eq("id", str(formData, "id"));
  done("/dashboard/bio-links");
}
