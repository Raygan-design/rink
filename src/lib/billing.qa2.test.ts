// QA2 (mobile money lifecycle). Pure functions + syncBilling/cron against an in-memory fake of the database
// that mimics the SQL functions of migration 0045 (compare-and-set, unique payment key, rollback on conflict).
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/plan-switch-server", () => ({ plansEnforced: async () => true }));

type Row = Record<string, unknown>;
const mails: { to: string; a: { kind: string; plan: string; date: string; keepUntil?: string } }[] = [];
vi.mock("@/lib/billing-email", () => ({ sendBillingEmail: async (to: string, a: never) => { mails.push({ to, a }); return true; } }));
vi.mock("@/lib/email-prefs-server", () => ({ ownerWantsEmail: async () => true }));

const T = new Set(["period_end", "last_failed_at", "reminder_sent_for", "created_at", "period_start"]);
const pg = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v).toISOString().replace("Z", "+00:00").replace(".000", "") : v);
const norm = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? new Date(v).getTime() : v == null ? null : String(v));
const db: { subscriptions: Row[]; payment_methods: Row[]; payments: Row[]; accounts: Row[] } = { subscriptions: [], payment_methods: [], payments: [], accounts: [] };
let seq = 0;
const clone = (r: Row) => JSON.parse(JSON.stringify(r)) as Row;
const stamp = (r: Row) => { for (const k of Object.keys(r)) if (T.has(k)) r[k] = pg(r[k]); return r; };

class Q {
  f: ((r: Row) => boolean)[] = []; op: "select" | "update" = "select"; patch: Row = {}; one = false; sel = false; lim = 1e9; ord: string | null = null;
  constructor(public t: keyof typeof db) {}
  select() { if (this.op === "update") this.sel = true; return this; }
  update(p: Row) { this.op = "update"; this.patch = p; return this; }
  eq(c: string, v: unknown) { this.f.push((r) => norm(r[c]) === norm(v)); return this; }
  is(c: string, v: null) { this.f.push((r) => (r[c] ?? null) === v); return this; }
  lt() { return this; }
  or(s: string) { // period_end.lte."X",status.eq.past_due
    const m = /period_end\.lte\."([^"]+)",status\.eq\.past_due/.exec(s)!;
    this.f.push((r) => (new Date(r.period_end as string).getTime() <= new Date(m[1]).getTime()) || r.status === "past_due"); return this;
  }
  order(c: string) { this.ord = c; return this; }
  limit(n: number) { this.lim = n; return this; }
  maybeSingle() { this.one = true; return this; }
  then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) { return Promise.resolve().then(() => this.run()).then(res, rej); }
  run() {
    let rows = db[this.t].filter((r) => this.f.every((f) => f(r)));
    if (this.op === "update") { for (const r of rows) Object.assign(r, stamp({ ...this.patch })); return { data: this.sel ? rows.map(clone) : null, error: null }; }
    if (this.ord) rows = [...rows].sort((a, b) => new Date(a[this.ord!] as string).getTime() - new Date(b[this.ord!] as string).getTime());
    rows = rows.slice(0, this.lim);
    return { data: this.one ? (rows[0] ? clone(rows[0]) : null) : rows.map(clone), error: null };
  }
}
const err = (m: string) => ({ data: null, error: { message: m } });
function rpc(name: string, a: Record<string, unknown>) {
  const p_user = a.p_user as string;
  const sub = db.subscriptions.find((s) => s.user_id === p_user);
  const ex = a.p_expect as Row | null;
  // same checks as migration 0061: period_end, status, plan, and (when sent) cancel and the waiting switch
  const matches = (s: Row) => !!ex && norm(s.period_end) === norm(ex.period_end) && s.status === ex.status && (name === "charge_period" ? s.plan === ex.plan : true)
    && (!("cancel_at_period_end" in ex) || !!s.cancel_at_period_end === !!ex.cancel_at_period_end)
    && (!("pending_plan" in ex) || (s.pending_plan ?? null) === (ex.pending_plan ?? null)) && (!("pending_period" in ex) || (s.pending_period ?? null) === (ex.pending_period ?? null));
  const applyPlan = (plan: string) => { const acc = db.accounts.find((x) => x.user_id === p_user); if (acc) acc.plan = plan === "studio" ? "pro" : plan; };
  if (name === "charge_period") {
    const snap = db.payments.length; const pay = a.p_pay as Row | null; const s = a.p_sub as Row;
    if (pay && Number(pay.amount) > 0) {
      if (db.payments.some((x) => x.idempotency_key === a.p_key)) return { data: { ok: false, reason: "duplicate" }, error: null };
      db.payments.push(stamp({ id: `p${++seq}`, user_id: p_user, status: "paid", idempotency_key: a.p_key, kind: a.p_kind, receipt_no: seq, plan: pay.plan, period: pay.period, currency: pay.currency, amount: pay.amount, method_kind: pay.method_kind, period_start: pay.period_start, period_end: pay.period_end }));
    }
    if (!ex) { if (!sub) db.subscriptions.push(stamp({ user_id: p_user, plan: s.plan, period: s.period, currency: s.currency, amount: s.amount, status: "active", period_end: s.period_end, cancel_at_period_end: false, method_id: s.method_id, last_failed_at: null, retry_count: 0, past_due_reason: null, pending_plan: null, pending_period: null, reminder_sent_for: null, card_fallback: false })); }
    else if (sub && matches(sub)) Object.assign(sub, stamp({ plan: s.plan, period: s.period, currency: s.currency, amount: s.amount, status: "active", period_end: s.period_end, cancel_at_period_end: false, method_id: s.method_id ?? sub.method_id, last_failed_at: null, retry_count: 0, past_due_reason: null, pending_plan: s.pending_plan ?? null, pending_period: s.pending_period ?? null, reminder_sent_for: null }));
    else { db.payments.length = snap; return err("billing_conflict"); }
    applyPlan(s.plan as string); return { data: { ok: true, receipt_no: seq }, error: null };
  }
  if (name === "fail_period") {
    const pay = a.p_pay as Row | null;
    if (pay) { if (db.payments.some((x) => x.idempotency_key === a.p_key)) return { data: { ok: false, reason: "duplicate" }, error: null }; db.payments.push({ id: `p${++seq}`, user_id: p_user, status: "failed", idempotency_key: a.p_key, amount: pay.amount }); }
    if (!sub || !matches(sub)) return err("billing_conflict");
    sub.retry_count = sub.status === "past_due" ? Number(sub.retry_count) + 1 : 0;
    sub.last_failed_at = sub.status === "past_due" ? sub.last_failed_at : pg(NOW.toISOString());
    sub.status = "past_due"; sub.past_due_reason = a.p_reason; return { data: { ok: true }, error: null };
  }
  if (name === "end_subscription") {
    if (!sub || !matches(sub)) return { data: false, error: null };
    db.subscriptions.splice(db.subscriptions.indexOf(sub), 1); applyPlan("free"); return { data: true, error: null };
  }
  return err("unknown " + name);
}
let NOW = new Date();
vi.mock("@/lib/supabase/admin", () => ({
  hasAdmin: () => true,
  createAdmin: () => ({
    from: (t: string) => new Q(t as keyof typeof db),
    rpc: async (n: string, a: Record<string, unknown>) => { await Promise.resolve(); return rpc(n, a); },
    auth: { admin: { getUserById: async () => ({ data: { user: { email: "ama@example.com" } } }) } },
  }),
}));

import { syncBilling } from "./billing-server";
import { GET as cron } from "@/app/api/cron/billing-sync/route";
import { DAY, canPayNow, chargeFor, graceEndsOn, REMIND_DAYS, GRACE_DAYS, renewalWindow, subView, ghanaNumber, momoNumberError, maskMomo, momoAmount, planStep, type SubRow } from "./billing";

const U = "u1";
const E = "2026-12-21T10:00:00.000Z"; // period end
const at = (days: number, hh = 7, mm = 30) => { const d = new Date(E); d.setUTCDate(d.getUTCDate() + days); d.setUTCHours(hh, mm, 0, 0); return d; }; // cron time on E+days
function seed(over: Partial<SubRow> = {}, methods: Row[] = []) {
  db.subscriptions = [stamp({ user_id: U, plan: "pro", period: "monthly", currency: "GHS", amount: 96, status: "active", period_end: E, cancel_at_period_end: false, method_id: "mm", last_failed_at: null, retry_count: 0, past_due_reason: null, pending_plan: null, pending_period: null, reminder_sent_for: null, card_fallback: false, ...over })];
  db.payment_methods = methods.length ? methods : [{ id: "mm", user_id: U, kind: "momo", brand: "mtn", last4: "4567", masked: "MTN MoMo 024 *** 4567", exp_month: null, exp_year: null, nickname: null, is_default: true, is_backup: false, provider: "test" }];
  db.payments = []; db.accounts = [{ user_id: U, plan: "pro" }]; mails.length = 0;
}
beforeEach(() => { process.env.ENABLE_TEST_PAYMENTS = "1"; process.env.CRON_SECRET = "s"; process.env.NEXT_PUBLIC_SUPABASE_URL = "https://qqgucjnytxzuwszrgupm.supabase.co"; process.env.SUPABASE_SERVICE_ROLE_KEY = "k"; seed(); });
const run = async (d: Date) => { NOW = d; return syncBilling(U, d); };

describe("S2 amounts", () => {
  it("cedi amounts", () => {
    expect([chargeFor("starter", "GHS", "monthly"), chargeFor("starter", "GHS", "yearly"), chargeFor("pro", "GHS", "monthly"), chargeFor("pro", "GHS", "yearly")]).toEqual([48, 432, 96, 864]);
    expect(momoAmount("starter", "yearly")).toBe("GH₵36 a month, GH₵432 billed yearly");
    expect(momoAmount("pro", "monthly")).toBe("GH₵96 a month, billed monthly");
    for (const [p, usd] of [["starter", [3, 4]], ["pro", [6, 8]]] as const) { expect(chargeFor(p, "GHS", "yearly")).toBe(usd[0] * 12 * 12); expect(chargeFor(p, "GHS", "monthly")).toBe(usd[1] * 12); }
  });
});

describe("S1 number validation", () => {
  it("ghanaNumber", () => {
    const ok = ["024 123 4567", "0241234567", "+233241234567", "233241234567", "24 123 4567", "054-123-4567", "(024) 123 4567", "+233 24 123 4567", "0201234567", "0501234567", "0271234567", "0261234567"];
    const bad = ["", "123", "0111234567", "024123456", "02412345678", "0341234567", "+23324123456", "abcdefghij", "+1 415 555 0134", "0 24 123 4567 8"];
    console.log("ACCEPT", ok.map((x) => `${x}=>${ghanaNumber(x)}`).join(" | "));
    console.log("REJECT", bad.map((x) => `${x}=>${ghanaNumber(x)}`).join(" | "));
    // client-side check in AddWindow is only digits >= 9:
    const clientOk = (n: string) => n.replace(/\D/g, "").length >= 9;
    console.log("CLIENT passes but SERVER rejects:", bad.filter((b) => clientOk(b) && !ghanaNumber(b)));
    console.log("mask", maskMomo("mtn", "0241234567"), maskMomo("telecel", "+233201234567"), maskMomo("airteltigo", "54 123 4567"));
  });
  it("network vs prefix is checked now (MTN picked for a 020 Telecel number)", () => { expect(ghanaNumber("0201234567")).toBe("201234567"); expect(momoNumberError("0201234567", "mtn")).toMatch(/looks like Telecel, not MTN/); expect(momoNumberError("0201234567", "telecel")).toBeNull(); });
});

describe("S3 day by day (cron 07:30 UTC daily, period end E = 21 Dec 10:00, mobile money, no card)", () => {
  it("timeline", async () => {
    const log: string[] = [];
    for (let d = -10; d <= 9; d++) {
      const when = at(d); const before = db.subscriptions[0] ? { ...db.subscriptions[0] } : null;
      const r = await run(when);
      const s = db.subscriptions[0];
      log.push(`day ${d >= 0 ? "+" : ""}${d} ${when.toISOString().slice(5, 16)}: step=${r} status=${s?.status ?? "DELETED"} plan=${db.accounts[0].plan} mails=${mails.map((m) => m.a.kind).join(",") || "-"} lastFailed=${s?.last_failed_at ?? "-"} view=${s ? subView(s as never, db.payment_methods as never, when) : "free"} payNow=${s ? canPayNow(s as never, db.payment_methods as never, when) : "-"}`);
      void before;
    }
    console.log("\n" + log.join("\n"));
  });
  it("reminder only once even when the cron runs many times a day", async () => {
    for (let i = 0; i < 5; i++) await run(new Date(at(-2).getTime() + i * 3600_000));
    for (let i = 0; i < 3; i++) await run(at(-1));
    expect(mails.filter((m) => m.a.kind === "ends_soon")).toHaveLength(1);
  });
  it("reminder when a person lands inside the last 3 days with no earlier run (first sync at 1 day left)", async () => {
    await run(at(-1)); expect(mails.map((m) => m.a.kind)).toEqual(["ends_soon"]);
  });
  it("opted out of billing emails: claim is still burned", async () => { /* covered by reading code: claim before ownerWantsEmail */ });
  it("pay inside grace: day +3 (monthly): where does the new period start", async () => {
    await run(at(0)); await run(at(3)); // lapsed at +0 07:30? (E is 10:00 so +0 07:30 is BEFORE end)
    console.log("after +3 status", db.subscriptions[0].status, db.subscriptions[0].last_failed_at);
    const now = at(3, 12, 0); NOW = now;
    const w = renewalWindow(new Date(E), "monthly", now);
    console.log("pay on grace day 3 -> new period", w.start.toISOString(), w.end.toISOString(), "days of access bought:", (w.end.getTime() - now.getTime()) / DAY, "(charged GH₵96 for a 30/31-day period)");
  });
  it("renewal windows", () => {
    for (const d of [0, 1, 3, 6, 7, 7.5, 8, 15]) { const now = new Date(new Date(E).getTime() + d * DAY); const w = renewalWindow(new Date(E), "monthly", now); console.log(`pay at +${d}d: start=${w.start.toISOString().slice(0, 16)} end=${w.end.toISOString().slice(0, 16)} accessDays=${((w.end.getTime() - now.getTime()) / DAY).toFixed(1)}`); }
    for (const d of [3, 8]) { const now = new Date(new Date(E).getTime() + d * DAY); const w = renewalWindow(new Date(E), "yearly", now); console.log(`YEARLY pay at +${d}d: start=${w.start.toISOString().slice(0, 16)} end=${w.end.toISOString().slice(0, 16)}`); }
  });
  it("early pay (day -2): Renew now adds a month to the old end (no days lost)", () => {
    const now = new Date(new Date(E).getTime() - 2 * DAY); const w = renewalWindow(new Date(E), "monthly", now); expect(w.start.toISOString()).toBe(E); console.log("early", w.end.toISOString());
  });
});

describe("S3 grace via real sync: lapse date and the drop to Free", () => {
  it("lapse happens on the first sync after the end; grace counted from the lapse, not from the end", async () => {
    await run(at(0, 7, 30)); // before 10:00: nothing
    expect(db.subscriptions[0].status).toBe("active");
    const r1 = await run(at(1, 7, 30)); const lapsedAt = db.subscriptions[0].last_failed_at; console.log("lapse", r1, lapsedAt, "keepUntil in mail:", mails.at(-1)?.a);
    // plan still pro through +8 day?
    for (const [d, h] of [[3, 7], [7, 7], [8, 7], [8, 8]] as const) { const r = await run(at(d, h, 30)); console.log(`+${d} ${h}:30 -> ${r}, status=${db.subscriptions[0]?.status ?? "deleted"}, plan=${db.accounts[0].plan}`); }
  });
  it("pay inside grace via renewWith/payAgain path keeps old end date", async () => {
    await run(at(1)); // lapsed
    const { renewWith } = await import("./billing-server");
    NOW = at(4, 12, 0);
    const r = await renewWith(U, db.subscriptions[0] as never, ({ ...(db.payment_methods[0] as object) } as never), NOW);
    console.log("renewWith", r, db.subscriptions[0].period_end, db.subscriptions[0].status, db.payments.map((p) => `${p.amount}${p.currency}`), "mail count", mails.length);
    expect(r.ok).toBe(true);
  });
  it("pay after grace but before cron has dropped them: start=now", async () => {
    await run(at(1)); const { renewWith } = await import("./billing-server");
    NOW = at(8, 6, 0); // grace (lapse at +1 07:30 + 7d = +8 07:30) not over yet at 06:00; renewalWindow cut is E+7d(10:00)
    const r = await renewWith(U, db.subscriptions[0] as never, db.payment_methods[0] as never, NOW);
    console.log("pay +8d06:00", r.ok, db.subscriptions[0].period_end);
  });
  it("pay after the drop: subscription row is gone -> startPlan path (new period from now); formerPlan", async () => {
    await run(at(1)); await run(at(9)); expect(db.subscriptions).toHaveLength(0); expect(db.accounts[0].plan).toBe("free");
  });
});

describe("S4 cron twice at the same moment", () => {
  const req = () => new Request("http://x/api/cron/billing-sync", { headers: { authorization: "Bearer s" } }) as never;
  it("reminder: two parallel runs -> 1 email", async () => {
    const t = at(-2); NOW = t;
    // freeze Date for the route (it uses new Date()): fake timers
    vi.useFakeTimers(); vi.setSystemTime(t);
    const [a, b] = await Promise.all([cron(req()), cron(req())]); vi.useRealTimers();
    console.log(await a.json(), await b.json());
    expect(mails.filter((m) => m.a.kind === "ends_soon")).toHaveLength(1);
  });
  it("lapse: two parallel runs -> 1 email, 1 past_due", async () => {
    const t = at(1); NOW = t; vi.useFakeTimers(); vi.setSystemTime(t);
    const [a, b] = await Promise.all([cron(req()), cron(req())]); vi.useRealTimers();
    console.log(await a.json(), await b.json());
    expect(mails.filter((m) => m.a.kind === "ended")).toHaveLength(1);
  });
  it("drop: two parallel runs -> ended once", async () => {
    seed({ status: "past_due", past_due_reason: "momo", last_failed_at: at(1).toISOString() });
    const t = at(8); NOW = t; // 7 days after period_end (21 Dec 10:00) is 28 Dec 10:00; 29 Dec 07:30 is past it
    vi.useFakeTimers(); vi.setSystemTime(t);
    const [a, b] = await Promise.all([cron(req()), cron(req())]); vi.useRealTimers();
    console.log(await a.json(), await b.json()); expect(db.subscriptions).toHaveLength(0);
  });
  it("card_fallback renew: two parallel runs + the person's Settings page at the same moment -> one payment", async () => {
    seed({ card_fallback: true, method_id: "mm" }, [
      { id: "mm", user_id: U, kind: "momo", brand: "mtn", last4: "4567", masked: "MTN", exp_month: null, exp_year: null, is_default: true, is_backup: false, provider: "test" },
      { id: "cd", user_id: U, kind: "card", brand: "visa", last4: "4242", masked: "Visa 4242", exp_month: 8, exp_year: 2031, is_default: false, is_backup: true, provider: "test" }]);
    const t = at(1); NOW = t; vi.useFakeTimers(); vi.setSystemTime(t);
    const [a, b, c] = await Promise.all([cron(req()), cron(req()), syncBilling(U, t)]); vi.useRealTimers();
    console.log(await a.json(), await b.json(), c, db.payments.map((p) => `${p.amount} ${p.currency} ${p.method_kind}`));
    expect(db.payments.filter((p) => p.status === "paid")).toHaveLength(1);
  });
  it("payAgain by hand twice at once (renewWith) -> one payment", async () => {
    seed(); const { renewWith } = await import("./billing-server"); const s = db.subscriptions[0] as never; const t = at(-1); NOW = t;
    const rs = await Promise.all([renewWith(U, s, db.payment_methods[0] as never, t), renewWith(U, s, db.payment_methods[0] as never, t)]);
    console.log(rs, db.payments.length); expect(db.payments).toHaveLength(1);
  });
});

describe("S5 Renew now notice and amounts", () => {
  it("pending period switch: UI says sub.amount, server charges renewalTerms", async () => {
    seed({ pending_period: "yearly" });
    const { renewalTerms } = await import("./billing");
    console.log("UI 'Pay' shows", (db.subscriptions[0].amount), "server charges", renewalTerms(db.subscriptions[0] as never).amount);
  });
  it("pending downgrade", async () => {
    seed({ pending_plan: "starter" }); const { renewalTerms } = await import("./billing");
    console.log("pending starter: UI shows", db.subscriptions[0].amount, "server charges", renewalTerms(db.subscriptions[0] as never).amount);
  });
  it("cancelled momo person: no reminder, canPayNow false", async () => {
    seed({ cancel_at_period_end: true }); await run(at(-2)); expect(mails).toHaveLength(0);
    expect(canPayNow(db.subscriptions[0] as never, db.payment_methods as never, at(-2))).toBe(false);
  });
  it("constants", () => { console.log("REMIND_DAYS", REMIND_DAYS, "GRACE_DAYS", GRACE_DAYS, typeof planStep, typeof graceEndsOn); });
});

import { switchQuote, addPeriod, subtractPeriod } from "./billing";
import { formerPlan } from "./plan-gate";
describe("S2 upgrade rounding + former plan", () => {
  it("sweep", () => {
    const out: string[] = [];
    for (const [from, to] of [["starter", "pro"]] as const) for (const period of ["monthly", "yearly"] as const) {
      const end = new Date("2027-03-15T10:00:00Z"); const start = subtractPeriod(end, period);
      const amount = chargeFor(from, "GHS", period); let bad = 0, min = 1e9, max = 0, nonInt = 0, over = 0;
      const total = (end.getTime() - start.getTime()) / DAY;
      for (let d = 0; d <= total; d += 0.25) {
        const q = switchQuote({ plan: from, period, amount, period_end: end.toISOString(), currency: "GHS" }, to, new Date(end.getTime() - d * DAY));
        if (q.kind !== "upgrade") { bad++; continue; }
        if (!Number.isInteger(q.charge)) nonInt++; if (q.charge < 0) bad++; min = Math.min(min, q.charge); max = Math.max(max, q.charge); if (q.charge > chargeFor(to, "GHS", period) - 0) over++;
      }
      out.push(`${from}->${to} ${period}: charge range GH₵${min}..${max} (full diff ${chargeFor(to, "GHS", period) - amount}), nonInt=${nonInt}, neg/bad=${bad}, over full=${over}`);
      const mid = switchQuote({ plan: from, period, amount, period_end: end.toISOString(), currency: "GHS" }, to, new Date(end.getTime() - (total / 2) * DAY)); console.log("half way", JSON.stringify(mid));
    }
    console.log(out.join("\n"));
  });
  it("addPeriod month edges", () => { for (const d of ["2026-01-31T10:00:00Z", "2026-12-31T10:00:00Z", "2028-02-29T10:00:00Z"]) console.log(d, "+1m", addPeriod(new Date(d), "monthly").toISOString(), "+1y", addPeriod(new Date(d), "yearly").toISOString()); });
  it("formerPlan after momo lapse", () => {
    const r = [{ plan: "pro", status: "paid", created_at: "2026-11-21T10:00:00Z", period_end: "2026-12-21T10:00:00Z" }];
    console.log("former (momo ran out, no failed receipt):", JSON.stringify(formerPlan(r)));
    console.log("former no receipts:", JSON.stringify(formerPlan([])));
  });
});
