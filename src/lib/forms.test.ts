import { describe, expect, it } from "vitest";
import { cleanQuestions, perDay, problemsFor, slugify, slugProblem, summarise, type Question, type ResponseRow } from "@/lib/forms";

const q = (id: string, type: Question["type"], extra: Partial<Question> = {}): Question => ({ id, type, label: id, help: "", required: false, options: [], ...extra });

describe("forms", () => {
  it("checks each kind of answer in plain words", () => {
    const qs = [q("nam", "short", { required: true }), q("eml", "email"), q("pick", "choice", { options: ["A", "B"] }), q("tck", "ticks", { options: ["A", "B"] }), q("rat", "rating"), q("day", "date"), q("num", "number")];
    expect(Object.keys(problemsFor(qs, {}))).toEqual(["nam"]);
    const bad = problemsFor(qs, { nam: "x", eml: "nope", pick: "C", tck: ["A", "Z"], rat: "9", day: "tomorrow", num: "abc" });
    expect(Object.keys(bad).sort()).toEqual(["day", "eml", "num", "pick", "rat", "tck"]);
    expect(problemsFor(qs, { nam: "Ayo", eml: "a@b.co", pick: "A", tck: ["A", "B"], rat: "5", day: "2027-02-11", num: "12.5" })).toEqual({});
  });

  it("drops unknown question types and trims options", () => {
    const out = cleanQuestions([{ id: "abc", type: "choice", label: "x", options: [" A ", "", 5, "B"] }, { id: "zzz", type: "script" }, null]);
    expect(out).toHaveLength(1);
    expect(out[0].options).toEqual(["A", "B"]);
  });

  it("makes link names", () => {
    expect(slugify("Ayo's Cakes & Treats!")).toBe("ayos-cakes-treats");
    expect(slugProblem("ab")).not.toBeNull();
    expect(slugProblem("book-me")).toBeNull();
  });

  it("sums answers for the charts", () => {
    const rows: ResponseRow[] = [
      { id: "1", form_id: "f", read_at: null, created_at: "2027-01-02T10:00:00Z", answers: { pick: "A", rat: "4" } },
      { id: "2", form_id: "f", read_at: null, created_at: "2027-01-02T11:00:00Z", answers: { pick: "A", rat: "2" } },
      { id: "3", form_id: "f", read_at: null, created_at: "2027-01-01T11:00:00Z", answers: { pick: "B" } },
    ];
    const s = summarise([q("pick", "choice", { options: ["A", "B"] }), q("rat", "rating")], rows);
    expect(s[0].kind === "bars" && s[0].bars.map((b) => b.count)).toEqual([2, 1]);
    expect(s[1].kind === "rating" && s[1].average).toBe(3);
    expect(perDay(rows, 3, "2027-01-02").map((d) => d.count)).toEqual([0, 1, 2]);
  });
});

describe("form summary periods", () => {
  const r = (id: string, at: string): ResponseRow => ({ id, form_id: "f", answers: {}, read_at: null, created_at: at });
  const rows = [r("a", "2026-12-02T09:00:00Z"), r("b", "2026-11-28T09:00:00Z"), r("c", "2026-11-20T09:00:00Z"), r("d", "2026-10-01T09:00:00Z"), r("e", "2026-03-01T09:00:00Z")];
  it("keeps only the answers in the period and compares with the days before", async () => {
    const { summaryFor } = await import("@/lib/forms");
    const w = summaryFor(rows, "7", "2026-12-02", "UTC");
    expect(w.rows.map((x) => x.id)).toEqual(["a", "b"]);
    expect(w.before).toBe(1);
    expect(w.bars).toHaveLength(7);
    expect(w.bars.at(-1)).toEqual({ start: "2026-12-02", end: "2026-12-02", count: 1 });
    expect(summaryFor(rows, "30", "2026-12-02", "UTC").rows).toHaveLength(3);
    expect(summaryFor(rows, "90", "2026-12-02", "UTC").rows).toHaveLength(4);
  });
  it("All time counts everything; long spans use one bar a week", async () => {
    const { summaryFor } = await import("@/lib/forms");
    const all = summaryFor(rows, "all", "2026-12-02", "UTC");
    expect(all.rows).toHaveLength(5);
    expect(all.before).toBeNull();
    expect(all.step).toBe(7);
    expect(all.bars.reduce((s, b) => s + b.count, 0)).toBe(5);
    expect(summaryFor([r("x", "2026-12-02T09:00:00Z")], "all", "2026-12-02", "UTC").bars).toHaveLength(7);
  });
  it("uses the owner's time zone for the day", async () => {
    const { summaryFor } = await import("@/lib/forms");
    // 23:30 in Accra (UTC) is already the next day in Lagos (UTC+1)
    const late = [r("z", "2026-12-01T23:30:00Z")];
    expect(summaryFor(late, "7", "2026-12-02", "Africa/Lagos").bars.at(-1)!.count).toBe(1);
    expect(summaryFor(late, "7", "2026-12-02", "UTC").bars.at(-1)!.count).toBe(0);
  });
});
