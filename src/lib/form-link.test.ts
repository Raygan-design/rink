import { describe, expect, it } from "vitest";
import { FORM_LINK_LENGTH, newFormSlug } from "@/lib/form-link";
import { SLUG_OK, slugProblem } from "@/lib/forms";

describe("form links", () => {
  it("are made for the form: 8 easy letters and numbers that pass the database rule", () => {
    for (let i = 0; i < 200; i++) {
      const s = newFormSlug();
      expect(s).toHaveLength(FORM_LINK_LENGTH);
      expect(s).toMatch(/^[a-km-npqrstuvwxyz2-9]+$/); // no i, l, o, 0 or 1
      expect(SLUG_OK.test(s)).toBe(true);
      expect(slugProblem(s)).toBeNull();
    }
  });

  it("do not repeat in a thousand tries", () => {
    expect(new Set(Array.from({ length: 1000 }, newFormSlug)).size).toBe(1000);
  });

  it("a custom ending is checked in plain words", () => {
    expect(slugProblem("ab")).toBe("Use 3 to 40 letters, numbers or dashes.");
    expect(slugProblem("-book")).not.toBeNull();
    expect(slugProblem("new")).toBe("That name is taken. Try another.");
    expect(slugProblem("book-me")).toBeNull();
  });
});
