"use client";

import { PAGE_TABS, SectionTabs } from "@/components/dashboard/SectionTabs";
import { useMemo, useRef, useState } from "react";
import { Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { saveRules } from "@/app/dashboard/smart/actions";
import { PublicPage } from "@/components/public/PublicPage";
import {
  applyRules, blockLabel, COUNTRIES, countryLabel, newRuleId, SOURCES,
  type Action, type Cond, type SmartRule,
} from "@/lib/smart";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";

type PageProps = Pick<PageRow, "id" | "username" | "display_name" | "bio" | "avatar_url" | "layout" | "theme" | "socials">;

const fmtWhen = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function condText(c: Cond) {
  switch (c.t) {
    case "source": return `Comes from ${c.v}`;
    case "country": return `Is in ${countryLabel(c.v)}`;
    case "before": return `Before ${fmtWhen(c.v)}`;
    case "after": return `After ${fmtWhen(c.v)}`;
    case "returning": return c.v === "yes" ? "Has visited before" : "First visit";
  }
}

const input = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:border-ink";

export function SmartEditor({
  page, blocks, initialRules, suggestion,
}: { page: PageProps; blocks: BlockRow[]; initialRules: SmartRule[]; suggestion: { source: string; pct: number } | null }) {
  const [rules, setRules] = useState<SmartRule[]>(initialRules);
  const [editing, setEditing] = useState<SmartRule | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [asSource, setAsSource] = useState("");
  const [asCountry, setAsCountry] = useState("");
  const [asReturning, setAsReturning] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const label = (id: string) => { const b = blocks.find((x) => x.id === id); return b ? blockLabel(b) : "a block that was deleted"; };

  const persist = (next: SmartRule[]) => {
    setRules(next);
    setStatus("saving"); setError("");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const r = await saveRules(next);
      if (r.ok) setStatus("saved"); else { setStatus("error"); setError(r.error); }
    }, 300);
  };

  const preview = useMemo(
    () => applyRules(rules, { source: asSource || null, country: asCountry || null, returning: asReturning, now: Date.now() }, blocks),
    [rules, asSource, asCountry, asReturning, blocks],
  );

  const save = (r: SmartRule) => {
    persist(rules.some((x) => x.id === r.id) ? rules.map((x) => (x.id === r.id ? r : x)) : [...rules, r]);
    setEditing(null);
  };

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-bold md:text-4xl">Page</h1>
          <p className="mt-1.5 text-sm text-muted">Smart: show different things to different visitors. Rules only change what they see, never your page itself.</p>
          <SectionTabs items={PAGE_TABS("smart")} className="mt-4" />
        </div>
        <span className="mt-2 text-xs font-medium text-muted" aria-live="polite">
          {status === "saving" && "Saving…"}{status === "saved" && "Saved"}{status === "error" && <span className="text-danger">{error}</span>}
        </span>
        <button onClick={() => setEditing({ id: newRuleId(), enabled: true, when: [], then: [] })}
          className="inline-flex items-center gap-2 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white hover:opacity-90"><Plus size={17} /> Add rule</button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-3">
          {rules.length === 0 && (
            <div className="rounded-[20px] border border-dashed border-line px-6 py-12 text-center">
              <Sparkles className="mx-auto text-accent" size={26} />
              <p className="mt-3 text-sm font-semibold">No rules yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted">Example: if someone comes from TikTok, greet them and put your YouTube link first. Tap Add rule to try it.</p>
            </div>
          )}

          {rules.map((r) => (
            <article key={r.id} className={cx("rounded-[20px] border border-line bg-surface p-5", !r.enabled && "opacity-60")}>
              <div className="flex items-start gap-3">
                <button type="button" onClick={() => setEditing(r)} className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-bold text-white">IF</span>
                    {r.when.length === 0 ? <Chip>Any visitor</Chip> : r.when.map((c, i) => <Chip key={i}>{condText(c)}</Chip>)}
                  </div>
                  <div className="mt-3 flex gap-2.5">
                    <span className="mt-0.5 h-fit rounded-md bg-accent px-2 py-0.5 text-[11px] font-bold text-white">THEN</span>
                    <ul className="space-y-0.5 text-sm">
                      {r.then.map((a, i) => (
                        <li key={i}>{a.t === "greeting" ? <>Show greeting: “{a.v}”</> : a.t === "pin" ? <>Pin “{label(a.v)}” to the top</> : <>Hide “{label(a.v)}”</>}</li>
                      ))}
                    </ul>
                  </div>
                </button>
                <Switch on={r.enabled} onChange={(v) => persist(rules.map((x) => (x.id === r.id ? { ...x, enabled: v } : x)))} label={r.enabled ? "Turn off" : "Turn on"} />
                <button type="button" aria-label="Delete rule" onClick={() => persist(rules.filter((x) => x.id !== r.id))} className="rounded-lg p-1.5 text-danger hover:bg-app"><Trash2 size={16} /></button>
              </div>
            </article>
          ))}

          {suggestion && !rules.some((r) => r.when.some((c) => c.t === "source" && c.v === suggestion.source)) && (
            <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-accent-soft p-4">
              <Sparkles size={20} className="text-accent" />
              <p className="min-w-0 flex-1 text-sm"><b>Suggested for you</b><br /><span className="text-muted">{suggestion.pct}% of your visitors come from {suggestion.source}. Greet them differently?</span></p>
              <button type="button" onClick={() => persist([...rules, { id: newRuleId(), enabled: true, when: [{ t: "source", v: suggestion.source }], then: [{ t: "greeting", v: `Hey ${suggestion.source} 👋 great to see you here` }] }])}
                className="rounded-xl bg-surface px-4 py-2 text-[13px] font-semibold text-accent">Add rule</button>
            </div>
          )}

          <p className="px-1 pt-2 text-xs text-muted">Smart page is free for everyone while we launch. We work out where visitors come from using your bio links, the app they opened your link in, and where they clicked from. We never store anyone's IP address.</p>
        </div>

        <aside>
          <div className="xl:sticky xl:top-8">
            <p className="mb-3 text-center text-[11px] font-semibold tracking-[0.12em] text-muted">PREVIEW AS</p>
            <div className="mb-4 flex flex-wrap justify-center gap-2">
              <select value={asSource} onChange={(e) => setAsSource(e.target.value)} aria-label="Preview as visitor from" className="rounded-full bg-surface px-4 py-2 text-[13px] font-semibold">
                <option value="">Any source</option>{SOURCES.map((s) => <option key={s}>{s}</option>)}
              </select>
              <select value={asCountry} onChange={(e) => setAsCountry(e.target.value)} aria-label="Preview as visitor in" className="rounded-full bg-surface px-4 py-2 text-[13px] font-semibold">
                <option value="">Anywhere</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
              </select>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-surface px-4 py-2 text-[13px] font-semibold">
                <input type="checkbox" checked={asReturning} onChange={(e) => setAsReturning(e.target.checked)} className="accent-[#FF5A36]" /> Been here before
              </label>
            </div>
            <div className="relative mx-auto w-[340px] overflow-hidden rounded-[44px] border-8 border-ink bg-ink xl:w-[360px]">
              <div className="h-[680px] overflow-y-auto rounded-[36px] xl:h-[720px]">
                <PublicPage page={page} blocks={preview.blocks} greeting={preview.greeting} preview />
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-muted">{preview.matched ? `${preview.matched} ${preview.matched === 1 ? "rule applies" : "rules apply"} to this visitor` : "No rules apply to this visitor"}</p>
          </div>
        </aside>
      </div>

      {editing && <RuleModal rule={editing} blocks={blocks} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-lg bg-app px-2.5 py-1 text-xs font-semibold">{children}</span>;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={cx("relative h-6 w-10 shrink-0 rounded-full transition", on ? "bg-ok" : "bg-subtle")}>
      <i className={cx("absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all", on ? "left-[19px]" : "left-[3px]")} />
    </button>
  );
}

const COND_KINDS: { key: Cond["t"]; label: string }[] = [
  { key: "source", label: "Comes from…" }, { key: "country", label: "Is in…" }, { key: "returning", label: "Has visited before" },
  { key: "before", label: "Before a date" }, { key: "after", label: "After a date" },
];
const ACTION_KINDS: { key: Action["t"]; label: string }[] = [
  { key: "greeting", label: "Show a greeting" }, { key: "pin", label: "Pin a block to the top" }, { key: "hide", label: "Hide a block" },
];

const toLocal = (iso: string) => {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

function RuleModal({ rule, blocks, onClose, onSave }: { rule: SmartRule; blocks: BlockRow[]; onClose: () => void; onSave: (r: SmartRule) => void }) {
  const [when, setWhen] = useState<Cond[]>(rule.when);
  const [then, setThen] = useState<Action[]>(rule.then.length ? rule.then : [{ t: "greeting", v: "" }]);
  const [err, setErr] = useState("");
  const first = blocks[0]?.id ?? "";

  const addCond = (t: Cond["t"]) => {
    const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const c: Cond = t === "source" ? { t, v: SOURCES[0] } : t === "country" ? { t, v: "NG" } : t === "returning" ? { t, v: "yes" } : { t, v: soon };
    setWhen([...when, c]);
  };
  const addAction = (t: Action["t"]) => setThen([...then, t === "greeting" ? { t, v: "" } : { t, v: first }]);

  const submit = () => {
    if (!then.length) return setErr("Add at least one thing to show.");
    if (then.some((a) => a.t === "greeting" && !a.v.trim())) return setErr("Write the greeting, or remove it.");
    onSave({ ...rule, when, then });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 p-4 pt-[6vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Smart page rule" className="w-full max-w-[640px] rounded-[24px] bg-surface p-6 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center"><h2 className="flex-1 font-display text-xl font-bold">{rule.then.length ? "Edit rule" : "New rule"}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 hover:bg-app"><X size={20} /></button></div>

        <section className="rounded-2xl bg-app p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="rounded-md bg-ink px-2 py-0.5 text-[11px] font-bold text-white">IF</span> the visitor…</p>
          <div className="space-y-2">
            {when.length === 0 && <p className="text-[13px] text-muted">Any visitor. Add a condition to narrow it down.</p>}
            {when.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-[13px] font-semibold">{c.t === "source" ? "Comes from" : c.t === "country" ? "Is in" : c.t === "returning" ? "" : c.t === "before" ? "Before" : "After"}</span>
                <div className="min-w-0 flex-1">
                  {c.t === "source" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "source", v: e.target.value } : x)))}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>}
                  {c.t === "country" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "country", v: e.target.value } : x)))}>{COUNTRIES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
                  {c.t === "returning" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "returning", v: e.target.value as "yes" | "no" } : x)))}><option value="yes">Has visited before</option><option value="no">Is here for the first time</option></select>}
                  {(c.t === "before" || c.t === "after") && <input type="datetime-local" className={input} value={toLocal(c.v)} onChange={(e) => { const d = new Date(e.target.value); if (!Number.isNaN(d.getTime())) setWhen(when.map((x, j) => (j === i ? { t: c.t, v: d.toISOString() } as Cond : x))); }} />}
                </div>
                <button type="button" aria-label="Remove condition" onClick={() => setWhen(when.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-ink"><X size={16} /></button>
              </div>
            ))}
          </div>
          <Adder label="Add condition" options={COND_KINDS} onPick={(k) => addCond(k as Cond["t"])} />
        </section>

        <section className="mt-3 rounded-2xl bg-accent-soft p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-bold text-white">THEN</span> show…</p>
          <div className="space-y-2">
            {then.map((a, i) => (
              <div key={i} className="flex items-center gap-2 rounded-xl bg-surface p-2.5">
                <span className="w-28 shrink-0 pl-1 text-[13px] font-semibold text-muted">{a.t === "greeting" ? "Greeting" : a.t === "pin" ? "Pin to top" : "Hide"}</span>
                {a.t === "greeting"
                  ? <input className={input} value={a.v} maxLength={140} placeholder="Hey TikTok, here's the video you came from" onChange={(e) => setThen(then.map((x, j) => (j === i ? { t: "greeting", v: e.target.value } : x)))} />
                  : <select className={input} value={a.v} onChange={(e) => setThen(then.map((x, j) => (j === i ? { t: a.t, v: e.target.value } as Action : x)))}>
                      {blocks.map((b) => <option key={b.id} value={b.id}>{blockLabel(b)}</option>)}
                    </select>}
                <button type="button" aria-label="Remove action" onClick={() => setThen(then.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-ink"><X size={16} /></button>
              </div>
            ))}
          </div>
          <Adder label="Add action" options={ACTION_KINDS.filter((k) => k.key === "greeting" || blocks.length > 0)} onPick={(k) => addAction(k as Action["t"])} />
        </section>

        {err && <p role="alert" className="mt-3 text-xs font-medium text-danger">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-3 text-sm font-semibold hover:bg-app">Cancel</button>
          <button type="button" onClick={submit} className="inline-flex items-center gap-2 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white"><Loader2 className="hidden" size={14} />Save rule</button>
        </div>
      </div>
    </div>
  );
}

function Adder({ label, options, onPick }: { label: string; options: { key: string; label: string }[]; onPick: (k: string) => void }) {
  return (
    <select value="" onChange={(e) => { if (e.target.value) onPick(e.target.value); }} aria-label={label}
      className="mt-3 rounded-full bg-surface px-4 py-2 text-[13px] font-semibold">
      <option value="">+ {label}</option>
      {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
    </select>
  );
}
