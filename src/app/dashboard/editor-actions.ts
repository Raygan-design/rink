"use server";

import { sniffImage, EXT_OF } from "@/lib/image-bytes";
import { trackServer } from "@/lib/posthog-server";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { DEFAULT_DATA, DEFAULT_SIZE, guessTitle, cardDestination, DIAL_CODES } from "@/lib/blocks";
import { embedFor } from "@/lib/embeds";
import { FONTS } from "@/lib/font-stacks";
import { checkTheme } from "@/lib/theme-check";
import { insertShortLink } from "@/lib/links";
import { assertDestination } from "@/lib/safe-url";
import { findSitePreview } from "@/lib/site-preview";
import { wantsSitePreview } from "@/lib/thumbs";
import { CARD_NAME, cardNeedsFor, PLAN_NAME } from "@/lib/plan-limits";
import { fontRefusal } from "@/lib/font-access";
import { planNow } from "@/lib/plan-switch-server";
import { requirePage } from "@/lib/session";
import { cleanSocials } from "@/lib/socials";
import type { BlockKind, BlockRow, BlockSize, Social, Theme } from "@/lib/types";
import { isLinkUrl, isOwnImage, normaliseUrl } from "@/lib/utils";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const HEX = /^#[0-9a-fA-F]{6}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// no click count here: it would only count the rows the owner may read (their history window). Lifetime totals come from linkTotals().
const BLOCK_SELECT = "*, link:links(slug,destination,title)";
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const touch = () => revalidatePath("/dashboard", "layout");

/**
 * A card choosing `font` (or being added with it): refused when it is a NEW font the plan cannot use (Free 1st font, Starter the
 * first 3, Pro all; see src/lib/font-access.ts). Keeping the card's old font, or taking the page's own font, is always fine.
 */
async function cardFontLock(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], page: { id: string; theme: unknown }, userId: string, cardId: string | null, font: string | undefined): Promise<string | null> {
  if (!font) return null;
  const { plan, on } = await planNow(supabase, userId);
  if (!on) return null;
  let current: string | undefined;
  if (cardId) {
    const { data } = await supabase.from("blocks").select("data").eq("id", cardId).maybeSingle();
    current = String((data?.data as Record<string, unknown> | null)?.font ?? "") || undefined;
  }
  const pageFont = (page.theme as Theme | null)?.font || "space-grotesk";
  return fontRefusal(plan, on, font, current, [pageFont]);
}

/** Lifetime clicks per link (the running totals, never the click rows: Free and Starter can only read the rows of their history window). null when the database function is missing. */
async function linkTotals(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"]): Promise<Map<string, number> | null> {
  const { data, error } = await supabase.rpc("links_overview", { p_tz: "UTC" });
  if (error || !Array.isArray(data)) return null;
  return new Map((data as { link_id: string; total: number | string }[]).map((r) => [r.link_id, Number(r.total)]));
}

/** Normalises a row from the database into what the editor and the preview use. */
function shape(row: Record<string, unknown>, clicks = 0): BlockRow {
  const link = row.link as { slug: string; destination: string; title: string } | null;
  return {
    ...(row as unknown as BlockRow),
    link: link ? { slug: link.slug, destination: link.destination, title: link.title } : null,
    clicks,
  };
}

// ───────────────────────── page
export async function saveProfile(input: { display_name: string; bio: string }): Promise<Result> {
  const { supabase, page } = await requirePage();
  const { error } = await supabase.from("pages").update({
    display_name: input.display_name.trim().slice(0, 60),
    bio: input.bio.trim().slice(0, 160),
  }).eq("id", page.id);
  if (error) return fail(error.message);
  touch();
  return { ok: true };
}

/** Saves the look of the page. There is one layout (List), so it is always stored as "list" (the column and its old check stay in the database). */
export async function saveDesign(input: { theme: Theme }): Promise<Result> {
  const { supabase, page, user } = await requirePage();
  const checked = checkTheme(input.theme);
  if ("error" in checked) return fail(checked.error);
  const theme = checked.theme;
  const { plan, on } = await planNow(supabase, user.id);
  // a photo page background is on Starter and up; a page that already has one keeps it after a downgrade
  if (on && theme.bgMode === "image" && (page.theme as Theme).bgMode !== "image" && plan === "free") {
    return fail("A photo page background is on the Starter plan. Upgrade to use one.");
  }
  // fonts by order: Free the first font, Starter the first 3, Pro all 6. Only a NEW choice is checked: the font the page has stays.
  const was = (page.theme as Theme).font || "space-grotesk";
  const refused = fontRefusal(plan, on, theme.font, was);
  if (refused) return fail(refused);
  const { error } = await supabase.from("pages").update({ layout: "list", theme }).eq("id", page.id);
  if (error) return fail(error.message);
  touch();
  return { ok: true };
}

export async function saveSocials(list: Social[]): Promise<Result> {
  const { supabase, page } = await requirePage();
  const clean = cleanSocials(list);
  // the same checks as a card: blocked sites, other short links, over-long addresses
  for (const s of clean) {
    const unsafe = await assertDestination(s.url, { email: true });
    if (unsafe) return fail(unsafe);
  }
  const { error } = await supabase.from("pages").update({ socials: clean }).eq("id", page.id);
  if (error) return fail(error.message);
  touch();
  return { ok: true };
}

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

async function upload(formData: FormData, prefix: string): Promise<Result<{ url: string }>> {
  const { supabase, user } = await requirePage();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a photo first.");
  if (file.size > 4_000_000) return fail("That photo is over 4 MB.");
  if (!IMAGE_TYPES.includes(file.type)) return fail("Use a PNG, JPG, WebP or GIF.");
  const kind = await sniffImage(file); // the real type, not what the browser says
  if (!kind || !IMAGE_TYPES.includes(kind)) return fail("That file isn’t a picture we can use. Use a PNG, JPG, WebP or GIF.");
  const path = `${user.id}/${prefix}-${Date.now()}.${EXT_OF[kind]}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: kind, upsert: true });
  if (error) return fail(error.message);
  return { ok: true, url: supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl };
}

export async function uploadAvatar(formData: FormData): Promise<Result<{ url: string }>> {
  const res = await upload(formData, "avatar");
  if (!res.ok) return res;
  const { supabase, page, user } = await requirePage();
  const { error } = await supabase.from("pages").update({ avatar_url: res.url }).eq("id", page.id);
  if (error) return fail("The photo uploaded but couldn’t be saved to your page. Please try again.");
  // the photo it replaces is no longer used anywhere: remove that file (only ever one of this account's own)
  const old = typeof page.avatar_url === "string" ? page.avatar_url.split("/avatars/")[1]?.split("?")[0] : undefined;
  if (old && old.startsWith(`${user.id}/`)) await supabase.storage.from("avatars").remove([decodeURIComponent(old)]).catch(() => {});
  touch();
  return res;
}

export async function uploadBlockImage(formData: FormData): Promise<Result<{ url: string }>> {
  return upload(formData, "photo");
}

// ───────────────────────── blocks
const MAX_CARDS = 60;
const CAP_MESSAGE = `You've reached ${MAX_CARDS} cards. Remove one to add another.`;
async function atCap(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], pageId: string) {
  const { count } = await supabase.from("blocks").select("id", { count: "exact", head: true }).eq("page_id", pageId);
  return (count ?? 0) >= MAX_CARDS;
}

/** New things go to the top of the page, so people see what they just added. */
async function nextPosition(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], pageId: string) {
  const { data } = await supabase.from("blocks").select("position").eq("page_id", pageId).order("position", { ascending: true }).limit(1);
  return (data?.[0]?.position ?? 1) - 1;
}

/** Paste a link, get a block. The title is guessed from the address and can be edited later. */
export async function addLink(input: { url: string; title?: string; size?: BlockSize }): Promise<Result<{ block: BlockRow }>> {
  const { supabase, user, page } = await requirePage();
  if (await atCap(supabase, page.id)) return fail(CAP_MESSAGE);
  const destination = normaliseUrl(input.url);
  if (/^tel:/i.test(input.url.trim())) return fail(explainBadLink(input.url));
  if (!isLinkUrl(destination)) return fail(/[^\x00-\x7f]/.test(input.url) ? explainBadLink(input.url) : "That doesn't look like a link. Try instagram.com/you");
  const title = (input.title?.trim() || guessTitle(destination) || destination).slice(0, 80);
  const { link, error } = await insertShortLink(supabase, user.id, { title, destination });
  if (!link) return fail(error ?? "Couldn't add that link.");
  const { data, error: e2 } = await supabase.from("blocks").insert({
    page_id: page.id, kind: "link", size: input.size ?? "w",
    position: await nextPosition(supabase, page.id), link_id: link.id,
    // Paste a YouTube or Spotify link and it plays, exactly like an "Add video" card.
    data: embedFor(destination) ? { title, look: "player" } : { title },
  }).select(BLOCK_SELECT).single();
  if (e2 || !data) return fail(e2?.message ?? "Couldn't add that link.");
  touch();
  trackServer(user.id, "link_added");
  return { ok: true, block: shape(data) };
}

function weekFromNow() {
  const d = new Date(Date.now() + 7 * 86_400_000);
  d.setUTCHours(17, 0, 0, 0);
  return d.toISOString();
}

/** A card's own address (Tip, Video, Music, Photo): web links only, https:// added when missing, same blocked-address checks as a Link card. */
/** Why a pasted address was refused, in plain words. */
function explainBadLink(raw: string): string {
  const v = raw.trim();
  if (/^tel:/i.test(v)) return "A phone number can't be a link here. Use a WhatsApp card for numbers.";
  let host = "";
  try { host = new URL(normaliseUrl(v)).hostname; } catch { /* not a web address */ }
  if (/[^\x00-\x7f]/.test(v) || host.split(".").some((p) => p.startsWith("xn--"))) return "That address uses letters from another alphabet, which Rink can't accept for safety. Use an address written with a to z, numbers and dashes.";
  return "That link isn't valid.";
}

async function checkCardUrl(raw: string | undefined): Promise<{ url: string } | { error: string }> {
  const v = (raw ?? "").trim();
  if (!v) return { url: "" };
  const dest = normaliseUrl(v);
  if (!isLinkUrl(dest) || /^mailto:/i.test(dest)) return { error: explainBadLink(v) };
  const unsafe = await assertDestination(dest);
  if (unsafe) return { error: unsafe };
  return { url: dest };
}

/** A card the plan can't add yet. Used by add, duplicate and Undo, so no side door skips the lock. */
async function cardLock(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], userId: string, kind: string): Promise<string | null> {
  const { plan, on } = await planNow(supabase, userId);
  const need = cardNeedsFor(kind, plan, on);
  if (!need) return null;
  return `${CARD_NAME[kind] ?? "This card"} ${kind === "tip" ? "is" : "are"} on the ${PLAN_NAME[need]} plan. Upgrade to add ${kind === "tip" ? "it" : "them"}.`;
}

export async function addBlock(kind: BlockKind, extra?: Record<string, string>): Promise<Result<{ block: BlockRow }>> {
  const { supabase, page, user } = await requirePage();
  if (kind === "link") return fail("Paste a link to add one.");
  const locked = await cardLock(supabase, user.id, kind);
  if (locked) return fail(locked);
  if (await atCap(supabase, page.id)) return fail(CAP_MESSAGE);
  if (extra && typeof extra.font === "string" && extra.font) {
    if (!Object.hasOwn(FONTS, extra.font)) { const { font: _bad, ...rest } = extra; void _bad; extra = rest; }
    else { const fl = await cardFontLock(supabase, page, user.id, null, extra.font); if (fl) return fail(fl); }
  }
  if (extra && typeof extra.url === "string") {
    const c = await checkCardUrl(extra.url);
    if ("error" in c) return fail(c.error);
    extra = { ...extra, url: c.url };
  }
  const { data, error } = await supabase.from("blocks").insert({
    page_id: page.id, kind, size: DEFAULT_SIZE[kind],
    position: await nextPosition(supabase, page.id), data: { ...(DEFAULT_DATA[kind] ?? {}), ...(kind === "countdown" ? { at: weekFromNow() } : {}), ...(extra ?? {}) },
  }).select(BLOCK_SELECT).single();
  if (error || !data) return fail("Couldn't add that card. Please try again.");
  touch();
  return { ok: true, block: shape(data) };
}

/** The checks every saved card goes through (editing and Undo): photo ownership, known styles only, hex colours, field lengths, form ownership, site picture shape. Changes `data` in place. */
async function cleanCardData(supabase: Awaited<ReturnType<typeof requirePage>>["supabase"], data: Record<string, string>) {
  // a card's photo can only be one uploaded to Rink
  if (typeof data.image === "string" && data.image && !isOwnImage(data.image)) data.image = "";
  // a card's own style: only known values get saved, anything else falls back to the theme
  const pick = (k: string, ok: (v: string) => boolean) => { if (k in data && data[k] !== "" && !ok(data[k])) data[k] = ""; };
  pick("bg", (v) => /^#[0-9a-f]{3,8}$/i.test(v));
  pick("fg", (v) => /^#[0-9a-f]{3,8}$/i.test(v));
  pick("font", (v) => Object.hasOwn(FONTS, v));
  pick("shadow", (v) => ["none", "soft", "hard"].includes(v));
  pick("shadowColor", (v) => /^#[0-9a-f]{3,8}$/i.test(v));
  pick("hsize", (v) => ["s", "m", "l"].includes(v));
  pick("align", (v) => ["left", "centre", "right"].includes(v));
  // a note's text (Figma "Note · Style")
  pick("tsize", (v) => ["s", "m", "l", "xl"].includes(v));
  pick("weight", (v) => ["regular", "bold"].includes(v));
  pick("italic", (v) => v === "1");
  pick("qmark", (v) => v === "off");
  pick("border", (v) => ["thin", "thick"].includes(v));
  // a form card (Figma G10b / G10c)
  pick("density", (v) => v === "compact");
  pick("btnlook", (v) => ["outline", "soft"].includes(v));
  for (const k of ["show_icon", "show_line", "show_button"]) pick(k, (v) => v === "0");
  if (typeof data.button === "string") data.button = data.button.slice(0, 40);
  // the same limits the editor boxes have, kept on the server too
  for (const [k, n] of [["address", 300], ["message", 300], ["text", 300], ["phone", 30], ["label", 80], ["title", 80], ["alt", 200]] as const) {
    if (typeof data[k] === "string") data[k] = data[k].slice(0, n);
  }
  // the website picture can only be a web address (https or http)
  if (typeof data.preview === "string" && data.preview) {
    data.preview = data.preview.slice(0, 2000);
    if (!/^https?:\/\//i.test(data.preview) || !isLinkUrl(data.preview)) data.preview = "";
  }
  // a form card can only open one of the owner's own forms
  if (typeof data.form_id === "string" && data.form_id) {
    const ok = UUID.test(data.form_id) && Boolean((await supabase.from("forms").select("id").eq("id", data.form_id).maybeSingle()).data);
    if (!ok) data.form_id = "";
  }
  if (typeof data.subtitle === "string") data.subtitle = data.subtitle.slice(0, 80);
}

export interface BlockPatch {
  title?: string;
  url?: string;
  size?: BlockSize;
  visible?: boolean;
  data?: Record<string, string>;
}


export async function updateBlock(id: string, patch: BlockPatch): Promise<Result> {
  const { supabase, user } = await requirePage();
  const { data: block } = await supabase.from("blocks").select("id,kind,link_id,data").eq("id", id).maybeSingle();
  if (!block) return fail("That card was already deleted, maybe in another window. Refresh the page.");

  const data: Record<string, string> = { ...(block.data as Record<string, string>), ...(patch.data ?? {}) };
  if (patch.data && typeof patch.data.url === "string" && block.kind !== "link") {
    const c = await checkCardUrl(patch.data.url);
    if ("error" in c) return fail(c.error);
    data.url = c.url;
  }
  if (patch.title !== undefined) data.title = patch.title.slice(0, 80);
  await cleanCardData(supabase, data);
  // a card's own font counts toward the plan's number of fonts on the page
  if (patch.data && typeof patch.data.font === "string" && data.font && data.font !== (block.data as Record<string, string>)?.font) {
    const { page: pg } = await requirePage();
    const fl = await cardFontLock(supabase, pg, user.id, id, data.font);
    if (fl) return fail(fl);
  }
  // a WhatsApp number written the local way (0801…) needs the owner's country code: take it from their account once
  if (block.kind === "whatsapp" && patch.data?.phone !== undefined && !data.cc && hasAdmin()) {
    const { user } = await requirePage();
    const acc = await createAdmin().from("accounts").select("country").eq("user_id", user.id).maybeSingle();
    const dial = DIAL_CODES[(acc.data as { country?: string | null } | null)?.country ?? ""];
    if (dial) data.cc = dial;
  }

  if (block.kind === "link" && block.link_id) {
    const linkPatch: Record<string, string> = {};
    if (patch.title !== undefined) linkPatch.title = patch.title.slice(0, 80);
    if (patch.url !== undefined) {
      const dest = normaliseUrl(patch.url);
      if (!isLinkUrl(dest)) return fail(explainBadLink(patch.url));
      const unsafe = await assertDestination(dest, { email: true });
      if (unsafe) return fail(unsafe);
      linkPatch.destination = dest;
      // a different address means the old website picture no longer fits
      data.preview = "";
      if (data.thumb === "site") data.thumb = "icon"; // the short link stays the same, so old clicks and shares keep working
    }
    if (Object.keys(linkPatch).length) {
      const { error } = await supabase.from("links").update(linkPatch).eq("id", block.link_id);
      if (error) return fail(error.message);
    }
  }

  const update: Record<string, unknown> = { data };
  // WhatsApp, map and tip taps go through a short link of their own so Insights can count them
  if (["whatsapp", "map", "tip"].includes(block.kind)) {
    const dest = cardDestination(block.kind as BlockKind, data);
    if (dest) {
      if (block.link_id) {
        await supabase.from("links").update({ destination: dest }).eq("id", block.link_id);
      } else {
        const made = await insertShortLink(supabase, user.id, { title: data.title || block.kind, destination: dest });
        if (made.link) update.link_id = made.link.id;
      }
    }
  }
  if (patch.size) update.size = patch.size;
  if (patch.visible !== undefined) update.visible = patch.visible;
  const { error } = await supabase.from("blocks").update(update).eq("id", id);
  if (error) return fail(error.message);
  touch();
  return { ok: true };
}

export async function reorderBlocks(ids: string[]): Promise<Result> {
  const { supabase, page } = await requirePage();
  if (!Array.isArray(ids) || ids.length > MAX_CARDS + 40) return fail("You have too many cards to move at once. Refresh the page and try again.");
  if (!ids.every((id) => typeof id === "string" && UUID.test(id)) || new Set(ids).size !== ids.length) return fail("The order of your cards didn’t match what we have. Refresh the page and try again.");
  // every id must be one of this owner's own cards
  if (ids.length) {
    const { data: mine } = await supabase.from("blocks").select("id").eq("page_id", page.id).in("id", ids);
    if ((mine ?? []).length !== ids.length) return fail("One of those cards isn’t on your page any more. Refresh the page and try again.");
  }
  // one statement (migration 0042); until it is run, fall back to one update per card
  const { error: rpcError } = await supabase.rpc("reorder_blocks", { p_ids: ids });
  if (rpcError) {
    const results = await Promise.all(ids.map((id, i) => supabase.from("blocks").update({ position: i }).eq("id", id).eq("page_id", page.id)));
    const bad = results.find((r) => r.error);
    if (bad?.error) return fail(bad.error.message);
  }
  touch();
  return { ok: true };
}

export async function deleteBlock(id: string): Promise<Result> {
  const { supabase } = await requirePage();
  const { data: block } = await supabase.from("blocks").select("link_id").eq("id", id).maybeSingle();
  const { error } = await supabase.from("blocks").delete().eq("id", id);
  if (error) return fail(error.message);
  // A link nobody ever clicked is just clutter. One with history is kept so its stats stay.
  if (block?.link_id) {
    // the lifetime total, not the click rows (a Free or Starter owner can only read their history window, and old clicks must keep the link)
    const totals = await linkTotals(supabase);
    let clicked: boolean;
    if (totals) clicked = (totals.get(block.link_id as string) ?? 0) > 0;
    else clicked = Boolean((await supabase.from("clicks").select("id", { count: "exact", head: true }).eq("link_id", block.link_id)).count);
    if (!clicked) await supabase.from("links").delete().eq("id", block.link_id);
  }
  touch();
  return { ok: true };
}

/**
 * Puts back a card that was deleted, for Undo. It keeps its id, place and
 * look. A link card's short link is reused when it still exists, or made
 * again (a link with no clicks is removed when its card is deleted).
 */
export async function restoreBlock(b: BlockRow): Promise<Result<{ block: BlockRow }>> {
  const { supabase, user, page } = await requirePage();
  if (!b || typeof b.id !== "string" || !UUID.test(b.id)) return fail("Couldn't bring that card back. Refresh the page and try again.");
  // the card must not exist on someone else's page; the owner and page ids the browser sent are ignored
  const { data: there } = await supabase.from("blocks").select("id,page_id").eq("id", b.id).maybeSingle();
  if (there && there.page_id !== page.id) return fail("That card isn’t on your page. Refresh the page and try again.");
  // a card that is new, or whose kind differs from the stored one, goes through the same lock as adding one (never change a kind without it)
  const { data: stored } = there ? await supabase.from("blocks").select("kind").eq("id", b.id).maybeSingle() : { data: null };
  if (!there || stored?.kind !== b.kind) { const locked = await cardLock(supabase, user.id, String(b.kind)); if (locked) return fail(locked); }
  if (!there && (await atCap(supabase, page.id))) return fail(CAP_MESSAGE);
  const kinds: BlockKind[] = Object.keys(DEFAULT_SIZE) as BlockKind[];
  if (b.kind !== "link" && !kinds.includes(b.kind)) return fail("Couldn't bring that card back. Refresh the page and try again.");
  if (!["s", "w", "t", "l", "full"].includes(b.size)) return fail("Couldn't bring that card back. Refresh the page and try again.");

  // same checks as editing a card
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.data ?? {})) if (typeof v === "string") data[k] = v;
  if (b.kind !== "link" && typeof data.url === "string" && data.url) {
    const c = await checkCardUrl(data.url);
    if ("error" in c) return fail(c.error);
    data.url = c.url;
  }
  if (typeof data.title === "string") data.title = data.title.slice(0, 80);
  await cleanCardData(supabase, data);
  if (data.font) { const fl = await cardFontLock(supabase, page, user.id, b.id, data.font); if (fl) return fail(fl); }

  let linkId: string | null = null;
  // every card that points at a short link (link, WhatsApp, tip, map): it must be one of the owner's own, else it is made again
  if (b.kind === "link" || b.link_id) {
    const wanted = typeof b.link_id === "string" && UUID.test(b.link_id) ? b.link_id : null;
    const { data: link } = wanted ? await supabase.from("links").select("id").eq("id", wanted).maybeSingle() : { data: null };
    if (link) linkId = link.id as string;
    else {
      const destination = b.link?.destination ?? "";
      if (!isLinkUrl(destination)) return fail("Couldn't bring that card back. Refresh the page and try again.");
      const unsafe = await assertDestination(destination, { email: true });
      if (unsafe) return fail(unsafe);
      const made = await insertShortLink(supabase, user.id, { title: (b.link?.title || data.title || destination).slice(0, 80), destination });
      if (!made.link) return fail(made.error ?? "Couldn't bring that card back. Refresh the page and try again.");
      linkId = made.link.id;
    }
  }
  const row = {
    id: b.id, page_id: page.id, kind: b.kind, size: b.size, position: Number.isFinite(b.position) ? b.position : 0, data,
    link_id: linkId, visible: b.visible !== false,
    starts_at: validDate(b.starts_at), ends_at: validDate(b.ends_at),
  };
  const q = there
    ? supabase.from("blocks").update(row).eq("id", b.id).eq("page_id", page.id).select(BLOCK_SELECT).single()
    : supabase.from("blocks").insert(row).select(BLOCK_SELECT).single();
  const { data: saved, error } = await q;
  if (error || !saved) return fail(error?.message ?? "Couldn't bring that card back. Refresh the page and try again.");
  touch();
  const totals = linkId ? await linkTotals(supabase) : null;
  return { ok: true, block: shape(saved, linkId ? totals?.get(linkId) ?? 0 : 0) };
}

function validDate(v: unknown): string | null {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

/** Looks for the website's own picture and, when one is found, shows it on the card. The owner can remove it. */
export async function loadSitePreview(id: string, choose = false): Promise<Result<{ preview: string | null; applied: boolean }>> {
  const { supabase } = await requirePage();
  const { data: block } = await supabase.from("blocks").select("id,kind,data,link:links(destination)").eq("id", id).maybeSingle();
  if (!block || block.kind !== "link") return fail("That card was already deleted, maybe in another window. Refresh the page.");
  const link = block.link as unknown as { destination: string } | null;
  const address = link?.destination;
  if (!address || !wantsSitePreview(address)) return { ok: true, preview: null, applied: false };
  const preview = await findSitePreview(address);
  if (!preview) return { ok: true, preview: null, applied: false };
  // the lookup can take several seconds: read the card AGAIN now, so anything the owner changed meanwhile is kept
  const { data: fresh } = await supabase.from("blocks").select("data").eq("id", id).maybeSingle();
  if (!fresh) return fail("That card was already deleted, maybe in another window. Refresh the page.");
  const data: Record<string, string> = { ...(fresh.data as Record<string, string>), preview };
  // Looked up automatically: only fill an empty choice, never replace a picture the owner chose.
  // Asked for with the button: the owner wants it, so use it.
  const apply = choose || !data.thumb;
  if (apply) data.thumb = "site";
  const { error } = await supabase.from("blocks").update({ data }).eq("id", id);
  if (error) return fail(error.message);
  touch();
  return { ok: true, preview, applied: apply };
}

/** Copies a card. A link card gets its own new short link so the two count clicks separately. */
export async function duplicateBlock(id: string): Promise<Result<{ block: BlockRow }>> {
  const { supabase, user, page } = await requirePage();
  if (await atCap(supabase, page.id)) return fail(CAP_MESSAGE);
  const { data: src } = await supabase.from("blocks").select("*, link:links(slug,destination,title)").eq("id", id).maybeSingle();
  if (!src) return fail("That card was already deleted, maybe in another window. Refresh the page.");
  const locked = await cardLock(supabase, user.id, String(src.kind));
  if (locked) return fail(locked);
  let linkId: string | null = null;
  const srcLink = src.link as { destination: string; title: string } | null;
  if (src.link_id && srcLink) {
    const { link, error } = await insertShortLink(supabase, user.id, { title: srcLink.title, destination: srcLink.destination });
    if (!link) return fail(error ?? "Couldn't copy that card.");
    linkId = link.id;
  }
  const { data, error } = await supabase.from("blocks").insert({
    page_id: page.id, kind: src.kind, size: src.size, position: src.position, data: src.data,
    link_id: linkId, visible: src.visible, starts_at: src.starts_at, ends_at: src.ends_at,
  }).select(BLOCK_SELECT).single();
  if (error || !data) return fail(error?.message ?? "Couldn't copy that card.");
  touch();
  return { ok: true, block: shape(data) };
}
