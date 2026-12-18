// @vitest-environment node
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CHAIN, MIG, makeDb } from "@/lib/plan-sql-harness";

/**
 * 0064 (reassert the plan functions) run for real. It must give the FINAL behaviour whatever came before:
 * after the whole chain, run twice, run alone after only 0058, and after an old file was re-run by mistake.
 */
const FUNCS = ["plans_on()", "rank_of(text)", "plan_of(uuid)", "limit_of(text,text)", "font_allowed(text,text)", "owner_tz(uuid)", "window_edge(date,integer)", "limit_window(uuid,timestamp with time zone)", "count_first_send(uuid,text)", "send_usage_of(uuid,text)", "my_send_usage(text)", "count_invoice_send()", "working_rules(jsonb)", "rules_shape_ok(jsonb)",
  "enforce_invoice_limit()", "enforce_form_limit()", "enforce_client_limit()", "guard_block_plan()", "guard_page_plan()", "enforce_smart_rule_limit()", "reapply_plans_on_flag()", "guard_invoice_created()",
  "guard_invoice_sent()", "keep_bill_to_on_client_delete()", "stats_guard(integer,date,text,jsonb,boolean)", "history_days_of(uuid)", "my_lifetime_totals()", "clicks_this_month(uuid)", "strip_qr_json(jsonb)", "qr_locked(uuid)",
  "link_stats(uuid,integer,text)", "page_stats(uuid,integer,text)", "link_stats_range(uuid,date,date,text,jsonb)", "page_stats_range(uuid,date,date,text,jsonb)"];
const TRIGGERS = ["invoice_plan_limit", "form_plan_limit", "client_plan_limit", "guard_block_plan", "guard_page_plan", "smart_rule_limit", "reapply_plans_on_flag", "guard_invoice_created", "invoice_send_count_trg", "guard_invoice_sent_trg", "keep_bill_to_trg"];

const snapshot = async (db: PGlite) => {
  const defs: Record<string, string> = {};
  for (const f of FUNCS) defs[f] = ((await db.query("select pg_get_functiondef($1::regprocedure) as d", [`public.${f}`])).rows[0] as { d: string }).d;
  const trg = (await db.query("select tgname from pg_trigger where not tgisinternal order by 1")).rows.map((r) => (r as { tgname: string }).tgname);
  const flag = (await db.query("select on_ from app_flags where key = 'plan_limits'")).rows[0];
  return { defs, trg, flag };
};

let final: Awaited<ReturnType<typeof snapshot>>;
const dbs: PGlite[] = [];
beforeAll(async () => { const d = await makeDb(CHAIN); dbs.push(d); final = await snapshot(d); });
afterAll(async () => { for (const d of dbs) await d.close(); });

describe("0064 reassert the plan functions", () => {
  it("after 0056 to 0064 every function and trigger exists, the answers limit is gone, the switch is untouched", async () => {
    for (const f of FUNCS) expect(final.defs[f], f).toBeTruthy();
    for (const t of TRIGGERS) expect(final.trg, t).toContain(t);
    expect(final.trg).not.toContain("answer_plan_limit");
    expect(final.flag).toEqual({ on_: false });
    expect(final.defs["guard_block_plan()"]).toContain("font_allowed");
    expect(final.defs["guard_block_plan()"]).not.toContain("'tip'");
    expect(final.defs["guard_block_plan()"]).not.toContain("'whatsapp'");
  });

  it("is safe to run twice: nothing changes", async () => {
    const d = await makeDb([...CHAIN, "0064_reassert_plan_functions.sql", "0064_reassert_plan_functions.sql"]); dbs.push(d);
    expect(await snapshot(d)).toEqual(final);
  });

  it("run on its own after only 0058 (out of order): the final behaviour is restored", async () => {
    const d = await makeDb(["0058_plan_loopholes.sql", "0064_reassert_plan_functions.sql"]); dbs.push(d);
    expect(await snapshot(d)).toEqual(final);
  });

  it("an old file run alone by mistake puts old versions back; 0064 repairs it", async () => {
    const d = await makeDb(CHAIN); dbs.push(d);
    await d.exec(MIG("0058_plan_loopholes.sql"));
    const broken = await snapshot(d);
    expect(broken.defs["guard_block_plan()"]).toContain("'tip'"); // the Tip jar lock is back
    expect(broken.defs["limit_of(text,text)"]).not.toContain("drafts"); // the old limit_of has no draft cap (0066 added it)
    await d.exec(MIG("0064_reassert_plan_functions.sql"));
    expect(await snapshot(d)).toEqual(final);
  });

  it("0059 run again after 0060 puts the WhatsApp lock back; 0064 repairs it", async () => {
    const d = await makeDb(CHAIN); dbs.push(d);
    await d.exec(MIG("0059_tip_jar_free.sql"));
    expect((await snapshot(d)).defs["guard_block_plan()"]).toContain("'whatsapp'");
    await d.exec(MIG("0064_reassert_plan_functions.sql"));
    expect(await snapshot(d)).toEqual(final);
  });
});
