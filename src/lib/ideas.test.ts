import { describe, expect, it, vi } from "vitest";
import { ideasFor, ruleTipFor, type IdeaFacts } from "@/lib/ideas";
import { ruleLabel, type SmartRule } from "@/lib/smart";

vi.mock("@/components/BrandIcon", () => ({ BRAND: {} }));

// the "no QR scans yet" nudge shows for any busy page, so these tests look past it
const ids = (f: IdeaFacts) => ideasFor(f).map((i) => i.id).filter((id) => id !== "qr0");
const facts = (o: Partial<IdeaFacts> = {}): IdeaFacts => ({ base: "/dashboard", views: 200, taps: 60, rate: 30, directPct: 10, topSource: null, bestHour: null, qr: 0, coldCards: [], hasSmartRules: false, canSmart: true, ...o });

describe("ideas for you", () => {
  it("says nothing until there is enough behind it", () => {
    expect(ideasFor(facts({ views: 29, directPct: 90, topSource: { label: "Instagram", pct: 80 }, bestHour: "8 pm", qr: 5 }))).toEqual([]);
    expect(ideasFor(facts({ views: 30, directPct: 90 })).map((i) => i.id)).toEqual(["direct"]);
  });
  it("explains a big 'Direct' share and how to fix it", () => {
    const [i] = ideasFor(facts({ directPct: 62 }));
    expect(i.title).toContain("62%");
    expect(i.body).toContain("tagged link");
  });
  it("suggests a Smart rule for the biggest source, unless there already are rules", () => {
    expect(ideasFor(facts({ topSource: { label: "TikTok", pct: 45 } }))[0]).toMatchObject({ id: "source", cta: { href: "/dashboard/editor?mode=smart" } });
    expect(ids(facts({ topSource: { label: "TikTok", pct: 45 }, hasSmartRules: true }))).toEqual([]);
    // a plan without Smart rules is never pointed at them
    expect(ids(facts({ topSource: { label: "TikTok", pct: 45 }, canSmart: false }))).toEqual([]);
    expect(ruleTipFor(facts({ topSource: { label: "TikTok", pct: 45 }, canSmart: false }))).toMatchObject({ kind: "card", href: "/dashboard/editor" });
    expect(ruleTipFor(facts({ topSource: { label: "TikTok", pct: 45 } }))).toMatchObject({ kind: "rule" });
    expect(ids(facts({ topSource: { label: "TikTok", pct: 20 } }))).toEqual([]);
  });
  it("points out cards nobody tapped, once there are taps to compare with", () => {
    expect(ideasFor(facts({ coldCards: ["Old merch"] }))[0]).toMatchObject({ id: "cold", title: "A card nobody tapped" });
    expect(ideasFor(facts({ coldCards: ["A", "B", "C"] }))[0].title).toBe("3 cards nobody tapped");
    expect(ids(facts({ coldCards: ["Old merch"], taps: 3 }))).toEqual([]);
  });
  it("a low tap rate needs 100 visits", () => {
    expect(ideasFor(facts({ rate: 6, views: 150 }))[0].id).toBe("rate");
    expect(ids(facts({ rate: 6, views: 60 }))).toEqual([]);
  });
  it("QR: celebrates scans, or nudges when there are none", () => {
    expect(ideasFor(facts({ qr: 4 }))[0].title).toBe("4 people scanned your QR code");
    expect(ideasFor(facts({ qr: 1 }))[0].title).toBe("1 person scanned your QR code");
    expect(ideasFor(facts({ views: 60 }))[0].id).toBe("qr0");
    expect(ideasFor(facts({ views: 40 }))).toEqual([]);
  });
  it("shows at most three, the most important first", () => {
    const ids = ideasFor(facts({ directPct: 70, topSource: { label: "Instagram", pct: 40 }, coldCards: ["X"], rate: 5, bestHour: "8 pm", qr: 2 })).map((i) => i.id);
    expect(ids).toEqual(["direct", "source", "cold"]);
  });
});

describe("a Smart rule in plain words", () => {
  const rule = (when: SmartRule["when"], greeting?: string): SmartRule => ({ id: "r1", enabled: true, when, then: greeting ? [{ t: "greeting", v: greeting }] : [] });
  it("names who it is for and what it says", () => {
    expect(ruleLabel(rule([{ t: "source", v: "TikTok" }], "Hey TikTok fam"))).toBe("TikTok visitors · “Hey TikTok fam”");
    expect(ruleLabel(rule([{ t: "country", v: "GH" }, { t: "returning", v: "no" }]))).toBe("Visitors in Ghana · New visitors");
    expect(ruleLabel(rule([]))).toBe("Everyone");
    expect(ruleLabel(rule([{ t: "source", v: "Instagram" }], "A very long welcome message that goes on and on"))).toContain("…");
  });
});
