import { describe, expect, it } from "vitest";
import {
  autoPayer, canPayNow, chargeFor, graceOver, idemKey, isoKey, planStep, receiptNumber, renewalTerms, renewalWindow, retryDue, subView, switchQuote,
  type Method, type SubRow,
} from "./billing";
import { billingEmailWords } from "./billing-email";
import { receiptLines, receiptMethod } from "./billing-receipt";
import { pausedRulesLine, pauseOverCap } from "./billing-rules";
import { PRICES } from "./currency";
import { demoBilling } from "./demo-billing";
import { decideClaim } from "./invoice-claim";
import { amountMatches, bindReference, readReference, verifySignature } from "./webhook-verify";
import { createHmac } from "node:crypto";

const m = (o: Partial<Method>): Method => ({ id: "c", kind: "card", brand: "visa", last4: "4242", masked: "Visa ending 4242", exp_month: 8, exp_year: 2030, nickname: null, is_default: false, is_backup: false, ...o });
const momo = (o: Partial<Method> = {}) => m({ id: "k", kind: "momo", brand: "mtn", last4: "4567", masked: "MTN MoMo 024 *** 4567", exp_month: null, exp_year: null, ...o });
const sub = (o: Partial<SubRow> = {}): SubRow => ({ plan: "pro", period: "monthly", currency: "GHS", amount: 85, status: "active", period_end: "2026-12-10T00:00:00.000Z", cancel_at_period_end: false, method_id: "c", last_failed_at: null, ...o });

describe("catch-up renewals", () => {
  it("renews from the old end when on time", () => {
    const w = renewalWindow(new Date("2026-12-10T00:00:00Z"), "monthly", new Date("2026-12-10T08:00:00Z"));
    expect(w.start.toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(w.end.toISOString()).toBe("2027-01-10T00:00:00.000Z");
  });
  it("after months away charges once and starts the period now", () => {
    const now = new Date("2027-04-02T09:00:00Z");
    const w = renewalWindow(new Date("2026-12-10T00:00:00Z"), "monthly", now);
    expect(w.start.toISOString()).toBe(now.toISOString());
    expect(w.end.toISOString()).toBe("2027-05-02T09:00:00.000Z");
  });
  it("a gap longer than the grace days also restarts from now", () => {
    const now = new Date("2026-12-25T00:00:00Z");
    expect(renewalWindow(new Date("2026-12-10T00:00:00Z"), "monthly", now).start.toISOString()).toBe(now.toISOString());
  });
});

describe("grace and retries", () => {
  const failed = "2026-12-01T00:00:00Z";
  it("retries on day 1, 3 and 6, then stops", () => {
    expect(retryDue(failed, 0, new Date("2026-12-01T12:00:00Z"))).toBe(false);
    expect(retryDue(failed, 0, new Date("2026-12-02T00:00:00Z"))).toBe(true);
    expect(retryDue(failed, 1, new Date("2026-12-03T00:00:00Z"))).toBe(false);
    expect(retryDue(failed, 1, new Date("2026-12-04T00:00:00Z"))).toBe(true);
    expect(retryDue(failed, 2, new Date("2026-12-07T00:00:00Z"))).toBe(true);
    expect(retryDue(failed, 3, new Date("2026-12-07T23:00:00Z"))).toBe(false);
  });
  it("drops to Free after 7 days", () => {
    expect(graceOver(failed, new Date("2026-12-08T00:00:00Z"))).toBe(false);
    expect(graceOver(failed, new Date("2026-12-08T00:00:01Z"))).toBe(true);
    // the 7 days are counted from the day the period ended (period_end), which is where `failed` starts in this test
    expect(planStep(sub({ status: "past_due", last_failed_at: failed, period_end: failed, retry_count: 3 }), [m({ is_default: true })], new Date("2026-12-09T00:00:00Z"))).toEqual({ t: "end" });
  });
});

describe("who may be charged", () => {
  it("never charges a backup card for a mobile money plan unless switched on", () => {
    const ms = [momo({ is_default: true }), m({ is_backup: true })];
    expect(autoPayer(ms, false).payer).toBeNull();
    expect(autoPayer(ms, true).payer?.id).toBe("c");
    const after = new Date("2026-12-10T01:00:00Z");
    expect(planStep(sub({ method_id: "k" }), ms, after)).toEqual({ t: "lapse" });
    expect(planStep(sub({ method_id: "k", card_fallback: true }), ms, after).t).toBe("charge");
  });
  it("a card default renews; an expired default card falls to a backup card", () => {
    const after = new Date("2026-12-10T01:00:00Z");
    expect(planStep(sub(), [m({ is_default: true })], after).t).toBe("charge");
    const step = planStep(sub(), [m({ id: "old", is_default: true, exp_month: 1, exp_year: 2020 }), m({ id: "b", is_backup: true })], after);
    expect(step.t === "charge" && step.payer.id).toBe("b");
    expect(planStep(sub(), [m({ is_default: true, exp_month: 1, exp_year: 2020 })], after)).toEqual({ t: "fail", retry: false });
  });
  it("reminds mobile money 3 days before, once", () => {
    const ms = [momo({ is_default: true })];
    const now = new Date("2026-12-08T00:00:00Z");
    expect(planStep(sub({ method_id: "k" }), ms, now)).toEqual({ t: "remind" });
    expect(planStep(sub({ method_id: "k", reminder_sent_for: "2026-12-10T00:00:00.000Z" }), ms, now)).toEqual({ t: "none" });
    expect(planStep(sub(), [m({ is_default: true })], now)).toEqual({ t: "none" });
  });
  it("a cancelled plan ends on its day; mobile money that ran out shows as ending, not failed", () => {
    expect(planStep(sub({ cancel_at_period_end: true }), [], new Date("2026-12-11T00:00:00Z"))).toEqual({ t: "end" });
    expect(subView(sub({ status: "past_due", past_due_reason: "momo" }), [momo({ is_default: true })])).toBe("ends_soon");
    expect(subView(sub({ status: "past_due", past_due_reason: "failed" }), [])).toBe("failed");
  });
  it("Pay now only when something is due", () => {
    const now = new Date("2026-11-20T00:00:00Z");
    expect(canPayNow(sub(), [m({ is_default: true })], now)).toBe(false);
    expect(canPayNow(sub({ status: "past_due" }), [], now)).toBe(true);
    expect(canPayNow(sub({ method_id: "k" }), [momo({ is_default: true })], new Date("2026-12-08T00:00:00Z"))).toBe(true);
    expect(canPayNow(sub({ method_id: "k" }), [momo({ is_default: true })], now)).toBe(false);
  });
});

describe("switching plans", () => {
  it("upgrade halfway charges the difference for the days left", () => {
    // starter monthly GH₵48, 1 Dec -> 1 Jan; on 16.5 Dec half is left
    const q = switchQuote({ plan: "starter", period: "monthly", amount: 48, currency: "GHS", period_end: "2027-01-01T00:00:00Z" }, "pro", new Date("2026-12-16T12:00:00Z"));
    expect(q).toMatchObject({ kind: "upgrade", full: 96, credit: 24 });
    if (q.kind === "upgrade") expect(q.charge).toBe(Math.round(96 * q.share) - 24);
  });
  it("upgrade on the last moment costs nothing, downgrade waits for the end", () => {
    const s = { plan: "starter" as const, period: "monthly" as const, amount: 48, currency: "GHS" as const, period_end: "2027-01-01T00:00:00Z" };
    expect(switchQuote(s, "pro", new Date("2026-12-31T23:59:00Z"))).toMatchObject({ kind: "upgrade", charge: 0 });
    // at or after the end there is nothing left to switch: renew first (never a free upgrade)
    expect(switchQuote(s, "pro", new Date("2027-01-01T00:00:00Z"))).toEqual({ kind: "ended" });
    expect(switchQuote({ ...s, plan: "pro", amount: 96 }, "starter")).toEqual({ kind: "downgrade", on: s.period_end });
    expect(switchQuote(s, "starter")).toEqual({ kind: "same" });
  });
  it("a waiting downgrade or period switch is what the next renewal charges", () => {
    expect(renewalTerms(sub())).toEqual({ plan: "pro", period: "monthly", amount: 85 });
    expect(renewalTerms(sub({ pending_plan: "starter" }))).toEqual({ plan: "starter", period: "monthly", amount: 48 });
    expect(renewalTerms(sub({ pending_period: "yearly" }))).toEqual({ plan: "pro", period: "yearly", amount: chargeFor("pro", "GHS", "yearly") });
  });
});

describe("idempotency keys", () => {
  it("the same renewal always gets the same key, whatever spelling the date comes in", () => {
    expect(idemKey("renew", "u1", isoKey("2026-12-10T00:00:00+00:00"))).toBe(idemKey("renew", "u1", isoKey("2026-12-10T00:00:00.000Z")));
    expect(idemKey("renew", "u1", isoKey("2026-12-10T00:00:00Z"))).not.toBe(idemKey("renew", "u1", isoKey("2027-01-10T00:00:00Z")));
    expect(idemKey("fail", "u1", "x", 0)).not.toBe(idemKey("fail", "u1", "x", 1));
  });
});

describe("prices", () => {
  it("every currency: yearly is cheaper than monthly, Pro costs more than Starter, whole numbers", () => {
    for (const c of Object.keys(PRICES)) {
      for (const p of ["starter", "pro"] as const) {
        const [y, mo] = PRICES[c][p];
        expect(y).toBeLessThan(mo);
        expect([y, mo].every((x) => Number.isInteger(x) || (x < 10 && Number.isInteger(x * 2)))).toBe(true);
      }
      expect(PRICES[c].pro[1]).toBeGreaterThan(PRICES[c].starter[1]);
    }
  });
  it("demo Pro monthly matches the code price and dates follow today", () => {
    const now = new Date("2026-12-10T00:00:00Z");
    const active = demoBilling("active", now);
    expect(active.sub?.amount).toBe(chargeFor("pro", "USD", "monthly")); // a card plan is in US$
    expect(demoBilling("soon", now).sub?.amount).toBe(chargeFor("pro", "GHS", "monthly")); // mobile money is in cedis
    expect(new Date(active.sub!.period_end).getTime()).toBeGreaterThan(now.getTime());
    expect(new Date(demoBilling("ended", now).sub!.period_end).getTime()).toBeLessThan(now.getTime());
    expect(demoBilling(undefined).sub).toBeNull();
  });
});

describe("receipts and emails", () => {
  it("receipt numbers and lines, phone masked, no tax claimed", () => {
    expect(receiptNumber(12)).toBe("RNK-000012");
    const r = { id: "a1b2c3d4-0000-0000-0000-000000000000", plan: "pro", period: "monthly", currency: "GHS", amount: 85, status: "paid" as const, method_label: "MTN MoMo 024 *** 4567", method_kind: "momo" as const, method_last4: "4567", receipt_no: 12, created_at: "2026-12-10T00:00:00Z" };
    expect(receiptMethod(r)).toBe("MTN MoMo ••• ••• 4567");
    const lines = Object.fromEntries(receiptLines(r, "a@b.co"));
    expect(lines.From).toBe("Rink (rinkbio.com)");
    expect(lines["Receipt number"]).toBe("RNK-000012");
    expect(lines["Tax details"]).toBe("Not included");
  });
  it("plain email words", () => {
    expect(billingEmailWords({ kind: "ends_soon", plan: "Pro", date: "13 Dec 2026" }).lead).toBe("Your Pro plan ends on 13 Dec 2026. Renew in Rink.");
    expect(billingEmailWords({ kind: "failed", plan: "Pro", date: "x", keepUntil: "17 Dec 2026" }).lead).toContain("You keep Pro until 17 Dec 2026.");
  });
});

describe("Smart rules over the plan limit", () => {
  it("pauses switched-on rules past the cap and un-pauses on upgrade", () => {
    const rules: { id: string; enabled: boolean; paused_by_plan?: boolean }[] = [{ id: "a", enabled: true }, { id: "b", enabled: false }, { id: "c", enabled: true }, { id: "d", enabled: true }];
    const free = pauseOverCap(rules, 1);
    expect(free.map((r) => !!r.paused_by_plan)).toEqual([false, false, true, true]);
    expect(pausedRulesLine(free, 1)).toBe("2 rules are paused because your plan allows 1.");
    expect(pauseOverCap(free, null).some((r) => r.paused_by_plan)).toBe(false);
  });
});

describe("webhook helpers", () => {
  const secret = "test-secret";
  it("checks the HMAC-SHA512 of the raw body", () => {
    const body = '{"event":"charge.success"}';
    const sig = createHmac("sha512", secret).update(body).digest("hex");
    expect(verifySignature(body, sig, secret)).toBe(true);
    expect(verifySignature(body + " ", sig, secret)).toBe(false);
    expect(verifySignature(body, "abc", secret)).toBe(false);
    expect(verifySignature(body, null, secret)).toBe(false);
  });
  it("references are bound to one user, plan and period and can't be edited", () => {
    const uid = "11111111-2222-3333-4444-555555555555";
    const ref = bindReference(uid, "pro", "monthly", secret, "abcdef");
    expect(readReference(ref, secret)).toEqual({ userId: uid, plan: "pro", period: "monthly" });
    expect(readReference(ref.replace("_pro_", "_starter_"), secret)).toBeNull();
    expect(readReference(ref, "other")).toBeNull();
    expect(amountMatches(85, "GHS", { amount: 8500, currency: "GHS" })).toBe(true);
    expect(amountMatches(85, "GHS", { amount: 8500, currency: "USD" })).toBe(false);
  });
});

describe("I have paid this", () => {
  const now = new Date("2026-12-10T12:00:00Z");
  it("first claim is written, a stranger can't replace it, the same visitor can", () => {
    expect(decideClaim({ at: null, count: 0, window: null, visitor: null }, "v1", now)).toMatchObject({ ok: true, write: "first", count: 1 });
    const s = { at: now.toISOString(), count: 1, window: now.toISOString(), visitor: "v1" };
    expect(decideClaim(s, "v2", now)).toMatchObject({ ok: true, write: "keep" });
    expect(decideClaim(s, "v1", now)).toMatchObject({ ok: true, write: "replace", count: 2 });
  });
  it("at most 5 an hour, then the window opens again", () => {
    const s = { at: now.toISOString(), count: 5, window: new Date(now.getTime() - 10 * 60_000).toISOString(), visitor: "v1" };
    expect(decideClaim(s, "v1", now)).toEqual({ ok: false });
    expect(decideClaim(s, "v1", new Date(now.getTime() + 51 * 60_000))).toMatchObject({ ok: true, count: 1 });
  });
});
