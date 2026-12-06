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
