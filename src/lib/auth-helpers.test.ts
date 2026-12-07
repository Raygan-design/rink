import { describe, expect, it } from "vitest";
import { suggestEmail } from "./email-typo";
import { weakPassword } from "./password-strength";

describe("weakPassword", () => {
  it.each(["password1", "12345678", "Password123", "qwerty123", "aaaaaaaa", "Welcome123"])("refuses %s", (p) => expect(weakPassword(p)).not.toBeNull());
  it("refuses a password that holds the email name", () => expect(weakPassword("kofimensah2026", "kofimensah@gmail.com")).not.toBeNull());
  it.each(["blue-river-drums-77", "Tamale!sunrise9"])("accepts %s", (p) => expect(weakPassword(p, "ama@x.com")).toBeNull());
});

describe("suggestEmail", () => {
  it.each([["ama@gmial.con", "ama@gmail.com"], ["ama@gmail.con", "ama@gmail.com"], ["ama@yaho.com", "ama@yahoo.com"], ["ama@hotmial.com", "ama@hotmail.com"], ["ama@gmail", "ama@gmail.com"]])("%s → %s", (a, b) => expect(suggestEmail(a)).toBe(b));
  it.each(["ama@gmail.com", "ama@company.co.gh", "ama@rinkbio.com"])("leaves %s alone", (a) => expect(suggestEmail(a)).toBeNull());
});
