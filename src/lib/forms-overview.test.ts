import { describe, expect, it } from "vitest";
import { loadForms } from "@/lib/form-data";

/** A tiny stand-in for the database: every table answers with fixed rows, the counts call answers or fails. */
function fake(opts: { overview: { data?: unknown; error?: { message: string } }; calls: string[] }) {
  const rows: Record<string, unknown[]> = {
    forms: [{ id: "f1", slug: "a", title: "One", status: "open", created_at: "2026-12-01T00:00:00Z", questions: [], theme: {}, settings: {} }, { id: "f2", slug: "b", title: "Two", status: "open", created_at: "2026-11-01T00:00:00Z", questions: [], theme: {}, settings: {} }],
    blocks: [],
    form_responses: [{ created_at: "2026-12-05T10:00:00Z" }],
  };
  const builder = (table: string) => {
    opts.calls.push(table);
    const b: Record<string, unknown> = {};
    const chain = () => b;
    for (const k of ["select", "order", "eq", "is", "limit", "range"]) b[k] = chain;
    b.then = (res: (v: unknown) => unknown) => res({ data: rows[table] ?? [], error: null, count: 3 });
    return b;
  };
  return { from: builder, rpc: async (name: string) => { opts.calls.push("rpc:" + name); return opts.overview; } } as never;
}

describe("forms list counts", () => {
  it("uses one grouped call for every form's counts", async () => {
    const calls: string[] = [];
    const out = await loadForms(fake({ calls, overview: { data: [{ form_id: "f1", answers: "7", unread: 2, last_at: "2026-12-09T08:00:00Z" }] } }));
    expect(out.forms.map((f) => [f.answers, f.unread, f.last])).toEqual([[7, 2, "2026-12-09T08:00:00Z"], [0, 0, null]]);
    expect(calls.filter((c) => c === "form_responses")).toHaveLength(0);
  });
  it("falls back to asking per form when the database has no grouped call yet", async () => {
    const calls: string[] = [];
    const out = await loadForms(fake({ calls, overview: { error: { message: "function public.forms_overview() does not exist" } } }));
    expect(out.error).toBeUndefined();
    expect(out.forms).toHaveLength(2);
    expect(calls.filter((c) => c === "form_responses").length).toBe(6);
  });
});
