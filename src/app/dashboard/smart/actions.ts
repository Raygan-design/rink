"use server";

import { revalidatePath } from "next/cache";
import { cleanMsgStyle, COUNTRIES, SOURCES, type Action, type Cond, type SmartRule } from "@/lib/smart";
import { FONTS } from "@/lib/font-stacks";
import { friendlyDbError, getPlan, PLAN_LIMITS } from "@/lib/plan-limits";
import { requirePage } from "@/lib/session";

const iso = (v: string) => !Number.isNaN(new Date(v).getTime());

/** Saves all rules at once, keeping only what makes sense. */
export async function saveRules(rules: SmartRule[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const { supabase, page, user } = await requirePage();
  const plan = await getPlan(supabase, user.id);
  const { data: blocks } = await supabase.from("blocks").select("id").eq("page_id", page.id);
  const ids = new Set((blocks ?? []).map((b) => b.id as string));
  const codes = new Set(COUNTRIES.map(([c]) => c));
  const clean: SmartRule[] = [];
  for (const r of rules.slice(0, 20)) {
    const when: Cond[] = r.when.slice(0, 5).filter((c) =>
      (c.t === "source" && SOURCES.includes(c.v)) || (c.t === "country" && codes.has(c.v)) ||
      ((c.t === "before" || c.t === "after") && iso(c.v)) || (c.t === "returning" && (c.v === "yes" || c.v === "no")) || (c.t === "device" && (c.v === "phone" || c.v === "computer")));
    const then: Action[] = r.then.slice(0, 6).filter((a) =>
      (a.t === "greeting" && a.v.trim().length > 0) || ((a.t === "pin" || a.t === "hide") && ids.has(a.v)))
      .map((a) => (a.t === "greeting" ? { t: "greeting" as const, v: a.v.trim().slice(0, 140), ...(cleanMsgStyle(a.s, Object.keys(FONTS)) ? { s: cleanMsgStyle(a.s, Object.keys(FONTS)) } : {}) } : a));
    if (!then.length) continue;
    clean.push({ id: String(r.id).slice(0, 12), enabled: !!r.enabled, when, then });
  }
  const cap = PLAN_LIMITS[plan].smartRules;
  const had = Array.isArray(page.smart_rules) ? page.smart_rules.length : 0;
  if (cap !== null && clean.length > cap && clean.length > had) return { ok: false, error: friendlyDbError("plan_limit:smart_rules", plan) ?? "You've reached your rule limit." };
  const { error } = await supabase.from("pages").update({ smart_rules: clean }).eq("id", page.id);
  if (error) return { ok: false, error: friendlyDbError(error.message, plan) ?? (/smart_rules/.test(error.message) ? "Smart page isn't switched on for this database yet." : error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}
