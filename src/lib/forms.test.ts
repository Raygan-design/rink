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
