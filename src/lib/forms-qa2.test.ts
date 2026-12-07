import { describe, expect, it } from "vitest";
import { bytesMatch, fileIssue, isEmpty, phoneAnswer, problemWith, type Question } from "./forms";

const q = (type: string, extra: object = {}) => ({ id: "a", type, label: "x", required: false, options: [], ...extra }) as unknown as Question;

describe("email", () => {
  it.each(["a@x.com;", "<a@x.com>", "ama@x.c0m", "ama@-x.com", "ama@x_y.com", "a@x..com", "ama@x.com,", "x@y.com?cc=z@evil.com"])("refuses %s", (e) => {
    expect(problemWith(q("email"), e)).not.toBeNull();
  });
  it.each(["ama@example.com", "a.b+c@mail.co.gh", "ama@sub.example.org"])("accepts %s", (e) => {
    expect(problemWith(q("email"), e)).toBeNull();
  });
});

describe("phone", () => {
  it("does not double another country's code", () => {
    expect(phoneAnswer("+254", "254712345678")).toBe("+254 712345678");
    expect(phoneAnswer("+27", "27821234567")).toBe("+27 821234567");
  });
  it("drops a (0) trunk zero", () => expect(phoneAnswer("+233", "(0)244123456")).toBe("+233 244123456"));
  it("keeps the Ghana cases", () => {
    expect(phoneAnswer("+233", "0244123456")).toBe("+233 244123456");
    expect(phoneAnswer("+233", "233244123456")).toBe("+233 244123456");
  });
});

describe("files", () => {
  it("trusts the ending when the browser gives no type", () => expect(fileIssue({ name: "a.jpg", type: "", size: 100 })).toBeNull());
  it("still refuses a wrong type", () => expect(fileIssue({ name: "a.jpg", type: "text/html", size: 100 })).toBe("type"));
  it("refuses a program renamed as a picture", () => expect(bytesMatch("a.jpg", new Uint8Array([0x4d, 0x5a, 0, 0]))).toBe(false));
  it("takes a password-protected Word file", () => expect(bytesMatch("a.docx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))).toBe(true));
});

describe("answers", () => {
  it("treats spaces only as empty", () => expect(isEmpty("   ")).toBe(true));
  it("refuses a huge number", () => expect(problemWith(q("number"), "0".repeat(100000))).not.toBeNull());
});
