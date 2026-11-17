"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { insertShortLink } from "@/lib/links";
import { hashPassword } from "@/lib/password";
import { FONTS } from "@/lib/font-stacks";
import { PLATFORMS, vibeTheme } from "@/lib/presets";
import { requirePage } from "@/lib/session";
import type { BlockKind, BlockSize, FontKey, Layout, Theme } from "@/lib/types";
import { isHttpUrl, normaliseUrl } from "@/lib/utils";

const HEX = /^#[0-9a-fA-F]{6}$/;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const done = (path: string, error?: string): never => {
  revalidatePath("/dashboard", "layout");
  redirect(error ? `${path}?error=${encodeURIComponent(error)}` : path);
};

// ───────────────────────── page: profile + design
export async function updateProfile(formData: FormData) {
  const { supabase, user, page } = await requirePage();
  const patch: Record<string, string> = {
    display_name: str(formData, "display_name").slice(0, 60),
    bio: str(formData, "bio").slice(0, 160),
  };
  const file = formData.get("avatar");
  if (file instanceof File && file.size > 0) {
    if (file.size > 5_000_000) return done("/dashboard/page", "That photo is over 5 MB.");
    const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${user.id}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, upsert: true });
    if (error) return done("/dashboard/page", error.message);
    patch.avatar_url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }
  await supabase.from("pages").update(patch).eq("id", page.id);
  done("/dashboard/page");
}

export async function updateDesign(formData: FormData) {
  const { supabase, page } = await requirePage();
  const layout = str(formData, "layout") as Layout;
  const font = str(formData, "font") as FontKey;
  const colour = (k: string, fallback: string) => (HEX.test(str(formData, k)) ? str(formData, k) : fallback);
  const t = page.theme;
  const theme: Theme = {
    bg: colour("bg", t.bg), text: colour("text", t.text), accent: colour("accent", t.accent),
    button: colour("button", t.button), buttonText: colour("buttonText", t.buttonText),
    radius: Math.min(40, Math.max(0, Number(str(formData, "radius")) || 0)),
    font: font in FONTS ? font : t.font,
  };
  await supabase.from("pages")
    .update({ layout: ["list", "bento", "featured"].includes(layout) ? layout : page.layout, theme })
    .eq("id", page.id);
  done("/dashboard/page");
}

export async function applyVibe(formData: FormData) {
  const { supabase, page } = await requirePage();
  await supabase.from("pages").update({ theme: vibeTheme(str(formData, "vibe")) }).eq("id", page.id);
  done("/dashboard/page");
}

// ───────────────────────── blocks
const KINDS: BlockKind[] = ["link", "heading", "note", "now", "countdown", "whatsapp", "tip", "map", "video", "music", "photo"];

async function nextPosition(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], pageId: string) {
  const { data } = await supabase.from("blocks").select("position").eq("page_id", pageId).order("position", { ascending: false }).limit(1);
  return (data?.[0]?.position ?? -1) + 1;
}

export async function addLinkBlock(formData: FormData) {
  const { supabase, user, page } = await requirePage();
  const destination = normaliseUrl(str(formData, "url"));
  const title = str(formData, "title").slice(0, 80);
  if (!title || !isHttpUrl(destination)) return done("/dashboard/page", "Add a title and a valid link.");
  const { link, error } = await insertShortLink(supabase, user.id, { title, destination });
  if (!link) return done("/dashboard/page", error);
  await supabase.from("blocks").insert({
    page_id: page.id, kind: "link", size: (str(formData, "size") || "w") as BlockSize,
    position: await nextPosition(supabase, page.id), link_id: link.id, data: { title },
  });
  done("/dashboard/page");
}

export async function addBlock(formData: FormData) {
  const { supabase, page } = await requirePage();
  const kind = str(formData, "kind") as BlockKind;
  if (!KINDS.includes(kind) || kind === "link") return done("/dashboard/page", "Pick a block type.");

  const data: Record<string, string> = {};
  const put = (k: string, v: string) => { if (v) data[k] = v; };
  put("title", str(formData, "title").slice(0, 80));
  put("text", str(formData, "text").slice(0, 300));
  put("subtitle", str(formData, "subtitle").slice(0, 80));
  put("phone", str(formData, "phone").slice(0, 20));
  put("message", str(formData, "message").slice(0, 200));
  put("address", str(formData, "address").slice(0, 160));
  put("label", str(formData, "label").slice(0, 30));
  const at = str(formData, "at");
  if (at) { const d = new Date(at); if (!Number.isNaN(d.getTime())) data.at = d.toISOString(); }
  const url = normaliseUrl(str(formData, "url"));
  if (url) { if (!isHttpUrl(url)) return done("/dashboard/page", "That link isn't valid."); data.url = url; }
  if (kind === "photo") put("image", normaliseUrl(str(formData, "image")));

  await supabase.from("blocks").insert({
    page_id: page.id, kind, size: (str(formData, "size") || "s") as BlockSize,
    position: await nextPosition(supabase, page.id), data,
  });
  done("/dashboard/page");
}

export async function moveBlock(formData: FormData) {
  const { supabase, page } = await requirePage();
  const id = str(formData, "id"), dir = str(formData, "dir");
  const { data } = await supabase.from("blocks").select("id,position").eq("page_id", page.id).order("position");
  const list = data ?? [];
  const i = list.findIndex((b) => b.id === id);
  const j = dir === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return done("/dashboard/page");
  await supabase.from("blocks").update({ position: list[j].position }).eq("id", list[i].id);
  await supabase.from("blocks").update({ position: list[i].position }).eq("id", list[j].id);
  done("/dashboard/page");
}

export async function setBlockSize(formData: FormData) {
  const { supabase } = await requirePage();
  const size = str(formData, "size");
  if (["s", "w", "t", "l", "full"].includes(size)) await supabase.from("blocks").update({ size }).eq("id", str(formData, "id"));
  done("/dashboard/page");
}

export async function toggleBlock(formData: FormData) {
  const { supabase } = await requirePage();
  await supabase.from("blocks").update({ visible: str(formData, "visible") === "true" }).eq("id", str(formData, "id"));
  done("/dashboard/page");
}

export async function deleteBlock(formData: FormData) {
  const { supabase } = await requirePage();
  await supabase.from("blocks").delete().eq("id", str(formData, "id"));
  done("/dashboard/page");
}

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
