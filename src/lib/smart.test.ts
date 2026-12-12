import { describe, expect, it } from "vitest";
import { applyRules, cleanRules, COUNTRIES, fmtWhen, MAX_ACTIONS, MAX_CONDS, MAX_RULES, neverMatchReason, ruleLabel, ruleMatches, ruleNotes, type SmartRule, type Visitor } from "@/lib/smart";
import type { BlockRow } from "@/lib/types";

const v = (p: Partial<Visitor> = {}): Visitor => ({ source: null, country: null, returning: false, now: Date.parse("2026-12-09T12:00:00Z"), ...p });
const block = (id: string, position: number) => ({ id, position, kind: "link", data: {}, link: null }) as unknown as BlockRow;
const blocks = [block("a", 0), block("b", 1), block("c", 2)];
const rule = (id: string, when: SmartRule["when"], then: SmartRule["then"], enabled = true): SmartRule => ({ id, enabled, when, then });
const ids = new Set(["a", "b", "c"]);

describe("ruleMatches", () => {
  it("needs every condition (AND)", () => {
    const r = rule("1", [{ t: "source", v: "TikTok" }, { t: "country", v: "NG" }], []);
    expect(ruleMatches(r, v({ source: "tiktok", country: "ng" }))).toBe(true);
    expect(ruleMatches(r, v({ source: "TikTok", country: "GH" }))).toBe(false);
    expect(ruleMatches(r, v({ source: "TikTok" }))).toBe(false);
  });
  it("a rule with no conditions is for everyone, a disabled one for no one", () => {
    expect(ruleMatches(rule("1", [], []), v())).toBe(true);
    expect(ruleMatches(rule("1", [], [], false), v())).toBe(false);
  });
  it("handles dates and returning visitors", () => {
    expect(ruleMatches(rule("1", [{ t: "before", v: "2026-12-31T00:00:00Z" }], []), v())).toBe(true);
    expect(ruleMatches(rule("1", [{ t: "after", v: "2026-12-31T00:00:00Z" }], []), v())).toBe(false);
    expect(ruleMatches(rule("1", [{ t: "returning", v: "no" }], []), v())).toBe(true);
    expect(ruleMatches(rule("1", [{ t: "returning", v: "yes" }], []), v({ returning: true }))).toBe(true);
  });
});

describe("applyRules", () => {
  it("pins to the top, in rule order, and keeps the matched ids", () => {
    const out = applyRules([rule("r1", [], [{ t: "pin", v: "c" }]), rule("r2", [], [{ t: "pin", v: "b" }])], v(), blocks);
    expect(out.blocks.map((b) => b.id)).toEqual(["c", "b", "a"]);
    expect(out.matchedIds).toEqual(["r1", "r2"]);
    expect(out.matched).toBe(2);
  });
  it("only applies a rule when all its conditions match", () => {
    const rules = [rule("r1", [{ t: "source", v: "TikTok" }, { t: "country", v: "NG" }], [{ t: "hide", v: "a" }])];
    expect(applyRules(rules, v({ source: "TikTok", country: "GH" }), blocks).blocks).toHaveLength(3);
    expect(applyRules(rules, v({ source: "TikTok", country: "NG" }), blocks).blocks.map((b) => b.id)).toEqual(["b", "c"]);
  });
  it("hiding a card wins over pinning it, whatever the order", () => {
    const pinFirst = applyRules([rule("1", [], [{ t: "pin", v: "b" }]), rule("2", [], [{ t: "hide", v: "b" }])], v(), blocks);
    const hideFirst = applyRules([rule("1", [], [{ t: "hide", v: "b" }]), rule("2", [], [{ t: "pin", v: "b" }])], v(), blocks);
    expect(pinFirst.blocks.map((b) => b.id)).toEqual(["a", "c"]);
    expect(hideFirst.blocks.map((b) => b.id)).toEqual(["a", "c"]);
  });
  it("never leaves an empty page", () => {
    const out = applyRules([rule("1", [], [{ t: "hide", v: "a" }, { t: "hide", v: "b" }, { t: "hide", v: "c" }])], v(), blocks);
    expect(out.blocks.map((b) => b.id)).toEqual(["a", "b", "c"]);
  });
  it("the first greeting wins", () => {
    const out = applyRules([rule("1", [], [{ t: "greeting", v: "First" }]), rule("2", [], [{ t: "greeting", v: "Second" }])], v(), blocks);
    expect(out.greeting).toBe("First");
  });
  it("does nothing without rules", () => {
    expect(applyRules(undefined, v(), blocks).matchedIds).toEqual([]);
  });
});

describe("rules that cannot match or get in each other's way", () => {
  it("two different countries in one rule can never match", () => {
    expect(neverMatchReason([{ t: "country", v: "NG" }, { t: "country", v: "GH" }])).toMatch(/never match/);
    expect(neverMatchReason([{ t: "country", v: "NG" }, { t: "source", v: "TikTok" }])).toBeNull();
    expect(neverMatchReason([{ t: "after", v: "2026-12-31T00:00:00Z" }, { t: "before", v: "2026-12-01T00:00:00Z" }])).toMatch(/never match/);
  });
  it("says when a pin is hidden by another rule, and which rule greets first", () => {
    const rules = [rule("1", [], [{ t: "hide", v: "a" }, { t: "greeting", v: "Hi" }]), rule("2", [], [{ t: "pin", v: "a" }, { t: "greeting", v: "Yo" }])];
    const notes = ruleNotes(rules);
    expect(notes["2"].join(" ")).toContain("Hidden by rule 1");
    expect(notes["2"].join(" ")).toContain("Rule 1 decides the greeting first");
    expect(notes["1"]).toBeUndefined();
  });
});

describe("dates and countries", () => {
  it("prints dates in West Africa time", () => {
    expect(fmtWhen("2026-12-31T08:00:00.000Z")).toBe("Thu 31 Dec, 9:00 am");
    expect(ruleLabel(rule("1", [{ t: "before", v: "2026-12-31T08:00:00.000Z" }], []))).toBe("Before Thu 31 Dec, 9:00 am");
  });
  it("covers Africa with unique codes and keeps the first ones first", () => {
    const codes = COUNTRIES.map(([c]) => c);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.slice(0, 2)).toEqual(["NG", "GH"]);
    for (const c of ["DZ", "ZW", "MA", "SD", "SS", "CD"]) expect(codes).toContain(c);
  });
});

describe("cleanRules (what the server does before saving)", () => {
  it("keeps good rules", () => {
    const res = cleanRules([rule("1", [{ t: "country", v: "GH" }], [{ t: "greeting", v: "  Hi  " }, { t: "pin", v: "a" }])], ids, []);
    expect(res).toEqual({ ok: true, notices: [], rules: [rule("1", [{ t: "country", v: "GH" }], [{ t: "greeting", v: "Hi" }, { t: "pin", v: "a" }])] });
  });
  it("rejects the whole save when a condition is not recognised, naming the rule", () => {
    const good = rule("1", [], [{ t: "greeting", v: "Hi" }]);
    for (const bad of [{ t: "source", v: "Myspace" }, { t: "country", v: "XX" }, { t: "before", v: "not a date" }, { t: "returning", v: "maybe" }, { t: "nope", v: "x" }]) {
      const res = cleanRules([good, rule("2", [bad as never], [{ t: "greeting", v: "Hi" }])], ids, []);
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain("Rule 2 has a condition we don't recognise");
    }
  });
  it("drops steps that point at deleted cards, and rules left with nothing, and says so", () => {
    const res = cleanRules([rule("1", [], [{ t: "pin", v: "gone" }, { t: "greeting", v: "Hi" }]), rule("2", [], [{ t: "hide", v: "gone" }])], ids, []);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rules.map((r) => r.id)).toEqual(["1"]);
      expect(res.rules[0].then).toEqual([{ t: "greeting", v: "Hi" }]);
      expect(res.notices).toHaveLength(3);
      expect(res.notices.join(" ")).toContain("Rule 2 had nothing left to do");
    }
  });
  it("rejects too many rules, conditions or actions instead of cutting them", () => {
    const many = Array.from({ length: MAX_RULES + 1 }, (_, i) => rule(`r${i}`, [], [{ t: "greeting", v: "Hi" }]));
    expect(cleanRules(many, ids, []).ok).toBe(false);
    const conds = Array.from({ length: MAX_CONDS + 1 }, () => ({ t: "device", v: "phone" }) as const);
    expect(cleanRules([rule("1", [...conds], [{ t: "greeting", v: "Hi" }])], ids, [])).toMatchObject({ ok: false });
    const acts = Array.from({ length: MAX_ACTIONS + 1 }, () => ({ t: "pin", v: "a" }) as const);
    expect(cleanRules([rule("1", [], [...acts])], ids, [])).toMatchObject({ ok: false });
  });
  it("rejects things that are not a rule list", () => {
    expect(cleanRules("nope", ids, []).ok).toBe(false);
    expect(cleanRules([null], ids, []).ok).toBe(false);
  });
});

describe("ruleNotes: a rule that hides every card", () => {
  it("warns when the hide set covers every visible card", () => {
    const r = rule("r1", [{ t: "source", v: "TikTok" }], [{ t: "hide", v: "a" }, { t: "hide", v: "b" }, { t: "hide", v: "c" }]);
    expect(ruleNotes([r], ["a", "b", "c"]).r1?.join(" ")).toMatch(/hide everything/);
  });
  it("stays quiet when one card is left, or when no card list is given", () => {
    const r = rule("r1", [{ t: "source", v: "TikTok" }], [{ t: "hide", v: "a" }, { t: "hide", v: "b" }]);
    expect(ruleNotes([r], ["a", "b", "c"]).r1).toBeUndefined();
    expect(ruleNotes([r]).r1).toBeUndefined();
  });
});
