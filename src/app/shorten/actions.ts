"use server";

import { createHash } from "crypto";
import { headers } from "next/headers";
import { guessTitle } from "@/lib/blocks";
import { shortUrl } from "@/lib/brand";
import { verifyCaptcha } from "@/lib/recaptcha";
import { assertDestination } from "@/lib/safe-url";
import { createAdmin, hasAdmin } from "@/lib/supabase/admin";
import { normaliseUrl, randomSlug } from "@/lib/utils";

export type ShortenResult = { ok: true; slug: string; url: string } | { ok: false; error: string };

const NOT_READY = "Free short links aren't switched on yet. Try again soon.";

/**
 * Makes a short link for someone without an account, from the landing page.
 * Server only. Limited to 10 a day per person, counted with a hash of their
 * address that changes daily — the address itself is never stored.
 */
export async function shortenPublic(raw: string, captcha?: string): Promise<ShortenResult> {
  const input = String(raw ?? "").trim();
  if (!input) return { ok: false, error: "Paste a link first." };
  // check the link itself first, so a bad link gets the right message even when shortening is off
  const destination = normaliseUrl(input);
  // strict: with no account behind the link, if Google cannot be asked (in production) the link is not made until it can
  const unsafe = await assertDestination(destination, { strict: true });
  if (unsafe) return { ok: false, error: unsafe };
  if (!hasAdmin()) return { ok: false, error: NOT_READY };

  const h = await headers();
  const rawIp = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  // an IPv6 user can switch addresses freely inside their /64, so that whole block counts as one maker
  const ip = rawIp.includes(":") ? rawIp.split(":").slice(0, 4).join(":") : rawIp;
  // Google reCAPTCHA (invisible): stops scripts from making links in bulk. Does nothing until the keys are added.
  const human = await verifyCaptcha(captcha, "shorten", rawIp, { strict: true });
  if (!human.ok) {
    if (human.reason === "unavailable") return { ok: false, error: "We couldn't check this request right now. Please try again in a minute." };
    return { ok: false, error: human.reason === "missing" ? "We couldn't check that you're a person. Reload the page and try again." : "That looked like an automatic request. Try again, or create a free account." };
  }
  const day = new Date().toISOString().slice(0, 10);
  const maker = createHash("sha256").update(`free|${ip}|${day}`).digest("hex").slice(0, 24);

  const admin = createAdmin();
  for (let i = 0; i < 6; i++) {
    const slug = randomSlug();
    const { error } = await admin.from("links").insert({
      owner: null,
      maker_hash: maker,
      slug,
      title: guessTitle(destination) || "Short link",
      destination,
    });
    if (!error) return { ok: true, slug, url: shortUrl(slug) };
    if (error.code === "23505") continue; // that slug was taken, pick another
    if (/rate_limit:free_links_day/.test(error.message)) {
      return { ok: false, error: "That's 10 free links today. Create a free account to keep going." };
    }
    if (/maker_hash|owner|null value/i.test(error.message)) return { ok: false, error: NOT_READY };
    return { ok: false, error: "Couldn't make that short link. Try again." };
  }
  return { ok: false, error: "Couldn't make that short link. Try again." };
}
