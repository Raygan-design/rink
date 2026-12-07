import { describe, expect, it } from "vitest";
import { phoneAnswer, problemWith, type Question } from "@/lib/forms";

const q: Question = { id: "abc", type: "phone", label: "Phone", help: "", required: true, options: [] };

describe("phone answers on a form", () => {
  it("keeps a number typed with its own country code", () => {
    expect(phoneAnswer("+233", "+233 24 123 4567")).toBe("+233 24 123 4567");
    expect(problemWith(q, phoneAnswer("+233", "+233 24 123 4567"))).toBeNull();
  });
  it("drops a leading 0, since the country code takes its place", () => {
    expect(phoneAnswer("+233", "024 123 4567")).toBe("+233 24 123 4567");
  });
  it("refuses numbers that are too short", () => {
    expect(problemWith(q, phoneAnswer("+233", "12"))).not.toBeNull();
    expect(problemWith(q, phoneAnswer("+233", "12345"))).not.toBeNull();
  });
  it("accepts a Nigerian number", () => {
    expect(problemWith(q, phoneAnswer("+234", "0803 123 4567"))).toBeNull();
  });
});

describe("number answers on a form", () => {
  const n: Question = { id: "num", type: "number", label: "How many?", help: "", required: true, options: [] };
  it("accepts plain numbers and thousands", () => {
    for (const v of ["12", "1,000", "1 500", "2.5", "-3"]) expect(problemWith(n, v)).toBeNull();
  });
  it("refuses odd formats", () => {
    for (const v of ["0x10", "1e9", "abc", "1,00"]) expect(problemWith(n, v)).not.toBeNull();
  });
});

describe("phone and email tidy-up (QA round)", () => {
  const q = { id: "p", type: "phone", label: "Phone", required: false, options: [] } as unknown as Question;
  it("drops the trunk zero after a typed country code", () => {
    expect(phoneAnswer("+233", "+2330241234567")).toBe("+233 241234567");
    expect(phoneAnswer("+233", "+233 (0)24 123 4567")).toBe("+233 24 123 4567");
  });
  it("does not double a country code that is already there", () => {
    expect(phoneAnswer("+233", "233241234567")).toBe("+233 241234567");
    expect(phoneAnswer("+233", "00233241234567")).toBe("+233 241234567");
    expect(problemWith(q, phoneAnswer("+233", "233241234567"))).toBeNull();
  });
});

describe("email, date and ticks", () => {
  const mk = (type: string, options: string[] = []) => ({ id: "x", type, label: "x", required: false, options }) as unknown as Question;
  it("refuses typo emails", () => {
    for (const bad of ["ama@x..com", "ama@x.com,", "ama@x.com.", "ama@x", "a@@b.com"]) expect(problemWith(mk("email"), bad)).not.toBeNull();
    for (const ok of ["ama@x.com", "ama.o@mail.co.uk", "ama+1@x.io"]) expect(problemWith(mk("email"), ok)).toBeNull();
  });
  it("refuses days that do not exist", () => {
    for (const bad of ["2026-02-31", "0001-01-01", "2026-13-01", "9999-01-01"]) expect(problemWith(mk("date"), bad)).not.toBeNull();
    expect(problemWith(mk("date"), "2026-12-07")).toBeNull();
  });
  it("refuses a tick repeated", () => {
    expect(problemWith(mk("ticks", ["a", "b"]), ["a", "a", "a"])).not.toBeNull();
    expect(problemWith(mk("ticks", ["a", "b"]), ["a", "b"])).toBeNull();
  });
});
