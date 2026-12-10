import { describe, expect, it } from "vitest";
import { formCsv } from "@/lib/csv";
import type { Question, ResponseRow } from "@/lib/forms";

const q = (id: string, type: Question["type"], label: string): Question => ({ id, type, label, help: "", required: false, options: [] });

describe("formCsv", () => {
  const questions = [q("d", "date", "Day"), q("t", "time", "Time"), q("r", "rating", "Stars"), q("f", "file", "Photo"), q("p", "phone", "  ")];
  const rows: ResponseRow[] = [
    { id: "1", form_id: "x", read_at: null, created_at: "2026-12-07T09:05:00Z", answers: { d: "2026-12-12", t: "10:00", r: "4", f: { name: "a.jpg", path: "x/a.jpg", size: 10 }, p: "+233 24 123 4567" } },
    { id: "2", form_id: "x", read_at: "2026-12-07T10:00:00Z", created_at: "2026-12-06T09:05:00Z", answers: {} },
  ];
  const lines = formCsv({ questions }, rows, "Africa/Accra").split("\r\n");
  it("has a Read column and names blank questions", () => expect(lines[0]).toBe("Sent (Africa/Accra),Read,Day,Time,Stars,Photo,Untitled question"));
  it("keeps dates, times and ratings sortable, and notes files", () =>
    expect(lines[1]).toBe("2026-12-07 09:05,No,2026-12-12,10:00,4,File: a.jpg (download it from your Answers),+233 24 123 4567"));
  it("says Yes for a read answer and leaves empty answers blank", () => expect(lines[2]).toBe("2026-12-06 09:05,Yes,,,,,"));
});
