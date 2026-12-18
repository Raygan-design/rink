// QA-D: the page editor server actions (src/app/dashboard/editor-actions.ts) run for real against an in-memory fake of the
// tables they touch. Only the app layer is tested here (database triggers are in plan-insights.sql.qaD.test.ts).
// Every `it` says BLOCKED / BYPASSED / WRONGLY BLOCKED / BY DESIGN in its name.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("@/lib/posthog-server", () => ({ trackServer: () => {} }));
vi.mock("@/lib/supabase/admin", () => ({ hasAdmin: () => false, createAdmin: () => { throw new Error("no admin"); } }));
vi.mock("@/lib/safe-url", () => ({ assertDestination: async () => null }));
vi.mock("@/lib/site-preview", () => ({ findSitePreview: async () => null }));
vi.mock("@/lib/links", () => ({ insertShortLink: async () => ({ link: { id: crypto.randomUUID() }, error: null }) }));

type Row = Record<string, unknown>;
const S: { plan: "free" | "starter" | "pro"; on: boolean; tables: Record<string, Row[]>; pageId: string } = { plan: "free", on: true, tables: {}, pageId: "" };
vi.mock("@/lib/plan-switch-server", async () => { const { limitsFor } = await import("@/lib/plan-limits"); return { planNow: async () => ({ plan: S.plan, on: S.on, limits: limitsFor(S.plan, S.on) }) }; });

class Q {
  f: ((r: Row) => boolean)[] = []; op: "select" | "insert" | "update" | "delete" = "select"; payload: Row = {}; one = false; count = false; head = false; lim = 1e9; sel = false;
  constructor(public t: string) {}
  select(_c?: string, o?: { count?: string; head?: boolean }) { if (o?.count) { this.count = true; this.head = !!o.head; } if (this.op !== "select") this.sel = true; return this; }
  insert(p: Row) { this.op = "insert"; this.payload = p; return this; }
  update(p: Row) { this.op = "update"; this.payload = p; return this; }
  delete() { this.op = "delete"; return this; }
  eq(c: string, v: unknown) { this.f.push((r) => r[c] === v); return this; }
  in(c: string, v: unknown[]) { this.f.push((r) => v.includes(r[c])); return this; }
  not() { return this; }
  gte() { return this; }
  order() { return this; }
  limit(n: number) { this.lim = n; return this; }
  range() { return this; }
  single() { this.one = true; return this; }
  maybeSingle() { this.one = true; return this; }
  then(res: (v: unknown) => unknown, rej?: (e: unknown) => unknown) { return Promise.resolve().then(() => this.run()).then(res, rej); }
  run() {
    const tab = (S.tables[this.t] ??= []);
    if (this.op === "insert") { const r = { id: crypto.randomUUID(), visible: true, starts_at: null, ends_at: null, link_id: null, ...this.payload } as Row; tab.push(r); return { data: this.sel ? (this.one ? { ...r, link: null } : [r]) : null, error: null }; }
    const rows = tab.filter((r) => this.f.every((f) => f(r)));
    if (this.op === "update") { for (const r of rows) Object.assign(r, this.payload); return { data: this.sel ? (this.one ? (rows[0] ? { ...rows[0], link: null } : null) : rows) : null, error: null }; }
    if (this.op === "delete") { S.tables[this.t] = tab.filter((r) => !rows.includes(r)); return { data: null, error: null }; }
    if (this.count) return { data: null, count: rows.length, error: null };
    const out = rows.slice(0, this.lim).map((r) => ({ ...r, link: null }));
    return { data: this.one ? out[0] ?? null : out, error: null };
  }
}
const fake = { from: (t: string) => new Q(t), rpc: async () => ({ error: { message: "no rpc" } }), storage: { from: () => ({}) } };
vi.mock("@/lib/session", () => ({
  requirePage: async () => ({ supabase: fake, user: { id: "u1" }, page: (S.tables.pages ?? []).find((p) => p.id === S.pageId) }),
}));

import { saveRules } from "@/app/dashboard/smart/actions";
import { addBlock, duplicateBlock, restoreBlock, saveDesign, updateBlock } from "@/app/dashboard/editor-actions";
import type { BlockRow, Theme } from "@/lib/types";

const THEME: Theme = { bg: "#FFFFFF", text: "#14130F", accent: "#FF5A36", button: "#FFFFFF", buttonText: "#14130F", radius: 10, font: "inter", bgMode: "solid" };
const theme = (p: Partial<Theme> & Record<string, unknown> = {}) => ({ ...THEME, ...p }) as Theme;
const pageTheme = () => (S.tables.pages[0].theme as Theme);
const cards = () => S.tables.blocks;
const addRow = (kind: string, data: Record<string, string> = {}) => { const r = { id: crypto.randomUUID(), page_id: S.pageId, kind, size: "w", position: 0, data, link_id: null, visible: true, starts_at: null, ends_at: null }; (S.tables.blocks ??= []).push(r); return r; };

beforeEach(() => {
  S.plan = "free"; S.on = true; S.pageId = "p1";
  S.tables = { pages: [{ id: "p1", owner: "u1", theme: { ...THEME }, avatar_url: null }], blocks: [], links: [], forms: [] };
});

describe("FONTS by order: Free the first font, Starter the first 3, Pro all 6 (owner decision, 18 Dec)", () => {
  // the order is FONT_ORDER: space-grotesk, inter, dm-sans, poppins, playfair, fraunces. The test page already has 'inter' (kept as it was).
  it("BLOCKED: Free cannot add a card with a font beyond the first, nor change a card to one", async () => {
    const r = await addBlock("note", { font: "playfair" });
    expect(r.ok).toBe(false);
    const c = addRow("note", {});
    const u = await updateBlock(c.id, { data: { font: "playfair" } });
    expect(u.ok).toBe(false);
    expect(u.ok === false && u.error).toMatch(/1 font/);
    expect((await updateBlock(c.id, { data: { font: "space-grotesk" } })).ok).toBe(true); // the first font is open to everyone
  });

  it("BLOCKED: many small steps cannot take a Free page past the first font (each step is refused)", async () => {
    const ids = ["inter", "dm-sans", "poppins", "playfair", "fraunces"].map((f) => ({ f, c: addRow("note", {}) }));
    for (const { f, c } of ids) await updateBlock(c.id, { data: { font: f } });
    const used = new Set(cards().map((c) => (c.data as Record<string, string>).font).filter(Boolean));
    // only 'inter' got through, because it is the page's own font (a card naming it just follows the page)
    expect([...used]).toEqual(["inter"]);
  });

  it("Starter: the first 3 fonts on any card, not the 4th", async () => {
    S.plan = "starter";
    const [a, b, c] = [addRow("note"), addRow("note"), addRow("note")];
    expect((await updateBlock(a.id, { data: { font: "dm-sans" } })).ok).toBe(true);
    expect((await updateBlock(b.id, { data: { font: "space-grotesk" } })).ok).toBe(true);
    expect((await updateBlock(c.id, { data: { font: "poppins" } })).ok).toBe(false);
    expect((await saveDesign({ theme: theme({ font: "dm-sans" }) })).ok).toBe(true);
    expect((await saveDesign({ theme: theme({ font: "fraunces" }) })).ok).toBe(false);
  });

  it("Pro: all six, on the page and on cards", async () => {
    S.plan = "pro";
    for (const f of ["space-grotesk", "inter", "dm-sans", "poppins", "playfair", "fraunces"] as const) {
      expect((await saveDesign({ theme: theme({ font: f }) })).ok, f).toBe(true);
      expect((await addBlock("note", { font: f })).ok, f).toBe(true);
    }
  });

  it("BLOCKED: Duplicate and Undo-delete of a card with a font keep working for a font already there", async () => {
    const c = addRow("note", { font: "inter" });
    const d = await duplicateBlock(c.id);
    expect(d.ok).toBe(true);
    const keep = cards().find((x) => x.id === c.id)!;
    const { deleteBlock } = await import("@/app/dashboard/editor-actions");
    await deleteBlock(c.id);
    const back = await restoreBlock({ ...(keep as unknown as BlockRow), link: null });
    expect(back.ok).toBe(true);
    // but Undo-delete with a font the plan cannot use is refused
    const sneaky = await restoreBlock({ ...(keep as unknown as BlockRow), id: crypto.randomUUID(), data: { font: "playfair" }, link: null });
    expect(sneaky.ok).toBe(false);
  });

  it("BLOCKED: restoreBlock of an UNKNOWN id with extra data/ keys cannot smuggle a font the plan cannot use (cleanCardData runs, then the lock)", async () => {
    const r = await restoreBlock({ id: crypto.randomUUID(), kind: "note", size: "w", position: 0, data: { font: "fraunces", title: "x" }, visible: true, link: null } as unknown as BlockRow);
    expect(r.ok).toBe(false);
  });

  it("BLOCKED: Free can only pick the first font for the page; every theme (vibe) keeps an allowed font", async () => {
    for (const f of ["poppins", "playfair", "fraunces", "dm-sans"] as const) expect((await saveDesign({ theme: theme({ font: f }) })).ok, f).toBe(false);
    expect((await saveDesign({ theme: theme({ font: "space-grotesk" }) })).ok).toBe(true);
    // a vibe applies its colours but keeps the font the page had when the plan cannot use the vibe's font
    const { VIBES } = await import("@/lib/presets");
    const { presetFont, accessFor } = await import("@/lib/font-access");
    for (const v of VIBES) {
      const mixed = presetFont(v.theme, pageTheme().font, accessFor("free", true));
      expect(mixed.bg).toBe(v.theme.bg);
      expect((await saveDesign({ theme: mixed })).ok, v.key).toBe(true);
    }
    expect(pageTheme().font).toBe("space-grotesk");
  });

  it("a card that names the SAME font as the page follows the page (not a second font), so it can be added on Free", async () => {
    expect((await addBlock("note", { font: "inter" })).ok).toBe(true);   // the page's own font
    expect((await addBlock("note", { font: "playfair" })).ok).toBe(false);
  });

  it("'keeps what they had': a page that already has other fonts keeps them and can still edit everything else, but a NEW font outside the plan is refused", async () => {
    addRow("note", { font: "playfair" }); addRow("note", { font: "fraunces" }); const p = addRow("note", { font: "poppins" });
    expect((await updateBlock(p.id, { title: "new title" })).ok).toBe(true);
    expect((await updateBlock(p.id, { data: { font: "poppins", align: "left" } })).ok).toBe(true); // the same font again
    expect((await saveDesign({ theme: theme({ radius: 30 }) })).ok).toBe(true);
    expect((await updateBlock(p.id, { data: { font: "inter" } })).ok).toBe(true);   // back to the page's font
    const q = cards().find((c) => (c.data as Record<string, string>).font === "fraunces")! as { id: string };
    expect((await updateBlock(q.id, { data: { font: "dm-sans" } })).ok).toBe(false); // a new font the plan cannot use
    expect((await updateBlock(q.id, { data: { font: "space-grotesk" } })).ok).toBe(true);
  });

  it("FIXED: the font check uses Object.hasOwn, so prototype names like 'constructor' and 'toString' are not fonts", async () => {
    const r = await saveDesign({ theme: theme({ font: "constructor" as never }) });
    expect(r.ok).toBe(true);
    expect(pageTheme().font).toBe("space-grotesk"); // not a font: the default is used
    const c = addRow("note", {});
    await updateBlock(c.id, { data: { font: "toString" } });
    expect((cards().find((x) => x.id === c.id)!.data as Record<string, string>).font).toBe("");
  });

  it("FIXED: saveDesign keeps only the settings it knows, and refuses a huge blob", async () => {
    const r = await saveDesign({ theme: theme({ extraFonts: ["playfair", "fraunces"], cardFont: "poppins" }) });
    expect(r.ok).toBe(true);
    expect((pageTheme() as unknown as Record<string, unknown>).extraFonts).toBeUndefined();
    expect((pageTheme() as unknown as Record<string, unknown>).cardFont).toBeUndefined();
    const big = await saveDesign({ theme: theme({ blob: "x".repeat(200_000) }) });
    expect(big.ok).toBe(false);
  });
});

describe("PHOTO page background: Starter and up", () => {
  const photo = "https://x.supabase.co/storage/v1/object/public/avatars/u1/photo-1.png";
  beforeEach(() => { process.env.NEXT_PUBLIC_SUPABASE_URL = "https://x.supabase.co"; });

  it("BLOCKED: Free switching the mode to image (even with a bgImage already set in the same payload)", async () => {
    const r = await saveDesign({ theme: theme({ bgMode: "image", bgImage: photo }) });
    expect(r.ok === false ? r.error : "ok").toMatch(/Starter/);
  });

  it("BLOCKED: extra JSON keys cannot turn the mode on (bgMode is whitelisted, anything else becomes solid)", async () => {
    const r = await saveDesign({ theme: theme({ bgMode: "IMAGE" as never, bgImage: photo }) });
    expect(pageTheme().bgMode).toBe("solid");
    expect(r.ok).toBe(true);
  });

  it("BYPASSED (by design 'keeps what they had'): a Free page that already has a photo can swap it for a new photo forever", async () => {
    S.tables.pages[0].theme = { ...THEME, bgMode: "image", bgImage: photo };
    const r = await saveDesign({ theme: theme({ bgMode: "image", bgImage: photo.replace("photo-1", "photo-2") }) });
    expect(r.ok).toBe(true);
  });

  it("BLOCKED: Starter may; and with the switch off Free may too", async () => {
    S.plan = "starter";
    expect((await saveDesign({ theme: theme({ bgMode: "image", bgImage: photo }) })).ok).toBe(true);
    S.plan = "free"; S.on = false; S.tables.pages[0].theme = { ...THEME };
    expect((await saveDesign({ theme: theme({ bgMode: "image", bgImage: photo }) })).ok).toBe(true);
  });
});

describe("CARD KINDS", () => {
  it("BLOCKED: Free cannot add Countdown or Form; Tip jar and WhatsApp (and a pasted phone number) are free", async () => {
    expect((await addBlock("countdown")).ok).toBe(false);
    expect((await addBlock("form")).ok).toBe(false);
    expect((await addBlock("tip")).ok).toBe(true);
    expect((await addBlock("whatsapp", { phone: "0801 234 5678", title: "Chat" })).ok).toBe(true);
  });

  it("BLOCKED: Starter: Countdown yes, Form no", async () => {
    S.plan = "starter";
    expect((await addBlock("countdown")).ok).toBe(true);
    expect((await addBlock("form", { form_id: "x" })).ok).toBe(false);
  });

  it("BLOCKED: Duplicate of a Countdown that was left on a Free page after a downgrade", async () => {
    const c = addRow("countdown", { title: "x", at: new Date(Date.now() + 1e9).toISOString() });
    expect((await duplicateBlock(c.id)).ok).toBe(false);
  });

  it("FIXED: restoreBlock on an EXISTING card id cannot change its kind to Countdown or Form (the lock runs whenever the kind differs from the stored one)", async () => {
    const c = addRow("note", { text: "hello" });
    const r = await restoreBlock({ id: c.id, kind: "form", size: "w", position: 0, data: { text: "hello" }, visible: true, link: null } as unknown as BlockRow);
    expect(r.ok).toBe(false);
    expect(cards().find((x) => x.id === c.id)!.kind).toBe("note");
    const c2 = addRow("note", {});
    const r2 = await restoreBlock({ id: c2.id, kind: "countdown", size: "w", position: 0, data: {}, visible: true, link: null } as unknown as BlockRow);
    expect(r2.ok).toBe(false);
    expect(r2.ok === false && r2.error).toMatch(/Countdown cards are on the Starter plan/);
    expect(cards().find((x) => x.id === c2.id)!.kind).toBe("note");
    // the same kind as stored is not "adding": a Countdown that is already there can be saved again
    const c3 = addRow("countdown", { title: "x" });
    expect((await restoreBlock({ id: c3.id, kind: "countdown", size: "w", position: 0, data: { title: "y" }, visible: true, link: null } as unknown as BlockRow)).ok).toBe(true);
  });

  it("WRONGLY BLOCKED (small): Undo after deleting a Countdown that a Free page had from a past Starter plan is refused (restoring is treated as adding)", async () => {
    const c = addRow("countdown", { title: "x" });
    const copy = { ...c, link: null } as unknown as BlockRow;
    const { deleteBlock } = await import("@/app/dashboard/editor-actions");
    await deleteBlock(c.id);
    expect((await restoreBlock(copy)).ok).toBe(false);
  });
});

describe("SMART RULES: Pro only (existing rules paused, not deleted)", () => {
  const rule = (id: string, enabled = true, extra: Record<string, unknown> = {}) => ({ id, enabled, when: [{ t: "source", v: "TikTok" }], then: [{ t: "greeting", v: "hi" }], ...extra });
  const saved = () => (S.tables.pages[0].smart_rules ?? []) as { id: string; enabled: boolean; paused_by_plan?: boolean }[];

  it("BLOCKED: Free and Starter cannot add a rule (switched on or off); Pro can", async () => {
    for (const plan of ["free", "starter"] as const) {
      S.plan = plan; S.tables.pages[0].smart_rules = [];
      expect((await saveRules([rule("a")] as never)).ok, plan).toBe(false);
      expect((await saveRules([rule("a", false)] as never)).ok, plan).toBe(false);
    }
    S.plan = "pro";
    expect((await saveRules([rule("a"), rule("b"), rule("c"), rule("d")] as never)).ok).toBe(true);
  });

  it("BLOCKED: rules left from Pro are kept but paused on save; editing a paused rule or sending paused_by_plan:false changes nothing (still paused)", async () => {
    S.plan = "free";
    S.tables.pages[0].smart_rules = [rule("a", true, { paused_by_plan: true }), rule("b", true, { paused_by_plan: true })];
    const edited = await saveRules([rule("a", true, { paused_by_plan: false }), rule("b", true)] as never);
    expect(edited.ok).toBe(true);
    expect(saved().every((r) => r.paused_by_plan === true)).toBe(true);   // nothing works, nothing deleted
    expect(saved()).toHaveLength(2);
  });

  it("BYPASSED (harmless): with N paused rules a Free person can swap one for a different new one (count stays N); they all stay paused", async () => {
    S.plan = "free";
    S.tables.pages[0].smart_rules = [rule("a", true, { paused_by_plan: true }), rule("b", true, { paused_by_plan: true })];
    expect((await saveRules([rule("a"), rule("zzz")] as never)).ok).toBe(true);
    expect(saved().map((r) => r.id)).toEqual(["a", "zzz"]);
    expect(saved().every((r) => r.paused_by_plan)).toBe(true);
  });
});
