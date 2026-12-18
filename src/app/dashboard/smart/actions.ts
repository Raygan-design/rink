"use server";

import { revalidatePath } from "next/cache";
import { pauseOverCap } from "@/lib/billing-rules";
import { cleanRules, type SmartRule } from "@/lib/smart";
import { FONTS } from "@/lib/font-stacks";
import { friendlyDbError } from "@/lib/plan-limits";
import { planNow } from "@/lib/plan-switch-server";
import { requirePage } from "@/lib/session";

/** Saves all rules at once. A rule we cannot understand rejects the save, so a narrow rule never turns into "everyone". */
export async function saveRules(rules: SmartRule[]): Promise<{ ok: true; rules: SmartRule[]; notice?: string } | { ok: false; error: string }> {
  const { supabase, page, user } = await requirePage();
  const { plan, limits } = await planNow(supabase, user.id);
  const { data: blocks } = await supabase.from("blocks").select("id").eq("page_id", page.id);
  const ids = new Set((blocks ?? []).map((b) => b.id as string));
  const res = cleanRules(rules, ids, Object.keys(FONTS));
  if (!res.ok) return res;
  const cap = limits.smartRules;
  // rules over the plan's limit stay saved but switched off ("paused"), so a downgrade never deletes anything
  const clean = pauseOverCap(res.rules, cap);
  const had = Array.isArray(page.smart_rules) ? page.smart_rules.length : 0;
  if (cap !== null && clean.length > cap && clean.length > had) return { ok: false, error: friendlyDbError("plan_limit:smart_rules", plan) ?? "You've reached your rule limit." };
  const { error } = await supabase.from("pages").update({ smart_rules: clean }).eq("id", page.id);
  if (error) return { ok: false, error: friendlyDbError(error.message, plan) ?? (/smart_rules/.test(error.message) ? "Smart page isn't switched on for this database yet." : error.message) };
  revalidatePath("/", "layout");
  return { ok: true, rules: clean, ...(res.notices.length ? { notice: res.notices.join(" ") } : {}) };
}
