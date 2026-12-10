import { describe, expect, it } from "vitest";
import { alertKind, moreAnswersEmail, newAnswerEmail, VISITOR_NOTE } from "@/lib/form-alert";
import type { Question } from "@/lib/forms";

const q = (id: string, type: Question["type"], label: string): Question => ({ id, type, label, help: "", required: false, options: [] });

describe("form answer emails", () => {
  it("sends one email each for the first 10 in an hour, one 'more coming' at the 11th, then none", () => {
    expect([1, 10, 11, 12, 40].map(alertKind)).toEqual(["answer", "answer", "more", "none", "none"]);
  });

  it("says a file came in without claiming it is attached, and says who wrote the answers", () => {
    const m = newAnswerEmail({ to: "x", formId: "f1", title: "Shoot", total: 3, questions: [q("a", "short", "Name"), q("b", "file", "Photo")],
      answers: { a: "<b>Ama</b>", b: { name: "x.jpg", path: "f1/x.jpg", size: 10 } } });
    expect(m.text).not.toMatch(/attached/i);
    expect(m.text).toContain("Includes a file. Open it in your Answers.");
    expect(m.text).toContain(VISITOR_NOTE);
    expect(m.html).toContain("&lt;b&gt;Ama&lt;/b&gt;");
    expect(m.html).not.toContain("<b>Ama</b>");
  });

  it("the 'more answers' email has the count and a link, and escapes the form name", () => {
    const m = moreAnswersEmail({ to: "x", formId: "f1", title: "<i>Shoot</i>", total: 11 });
    expect(m.subject).toContain("More answers are coming in");
    expect(m.text).toContain("11 answers so far");
    expect(m.html).toContain("/dashboard/forms/f1/responses");
    expect(m.html).not.toContain("<i>Shoot</i>");
  });
});
