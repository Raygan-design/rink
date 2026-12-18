"use client";

import { whyFailed } from "@/lib/failed";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Lock, Plus, Sparkles, Trash2, X } from "lucide-react";
import { LockTag, LockTrigger, usePlanLock } from "@/components/plan/PlanLock";
import { PlanIcon } from "@/components/plan/PlanIcon";
import { LOCKS, lockButton, lockTitle } from "@/lib/plan-copy";
import {
  applyRules, blockLabel, COUNTRIES, countryLabel, fmtWhen, MAX_ACTIONS, MAX_CONDS, MAX_RULES, neverMatchReason, newRuleId, pausedCount, ruleNotes, SOURCES,
  type Action, type Cond, type MsgStyle, type SmartRule,
} from "@/lib/smart";
import { SmartMessage } from "@/components/public/SmartMessage";
import { FONTS } from "@/lib/font-stacks";
import type { BlockRow, PageRow } from "@/lib/types";
import { cx } from "@/lib/utils";
import { useModal } from "@/components/useModal";
import { SmartPausedNotice } from "@/components/smart/SmartPausedNotice";

export function condText(c: Cond) {
  switch (c.t) {
    case "source": return `Comes from ${c.v}`;
    case "country": return `Is in ${countryLabel(c.v)}`;
    case "before": return `Before ${fmtWhen(c.v)}`;
    case "after": return `After ${fmtWhen(c.v)}`;
    case "returning": return c.v === "yes" ? "Has visited before" : "First visit";
    case "device": return c.v === "phone" ? "Is on a phone" : "Is on a computer";
  }
}

const input = "w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:border-ink";

/** Who to preview the page as, shown above the phone while the Smart tab is open. */
export interface Visitor { source: string; country: string; returning: boolean; device?: "phone" | "computer" }

export function previewFor(rules: SmartRule[], v: Visitor, blocks: BlockRow[]) {
  return applyRules(rules, { source: v.source || null, country: v.country || null, returning: v.returning, device: v.device ?? "phone", now: Date.now() }, blocks);
}

export function PreviewAs({ v, onChange, matched }: { v: Visitor; onChange: (v: Visitor) => void; matched: number }) {
  const pill = "min-h-11 rounded-full border border-line bg-surface px-3.5 py-1.5 text-[12px] font-semibold lg:min-h-0";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <span className="text-xs font-semibold text-muted">Viewing as</span>
      <select value={v.source} onChange={(e) => onChange({ ...v, source: e.target.value })} aria-label="Visitor comes from" className={pill}>
        <option value="">Anyone</option>{SOURCES.map((s) => <option key={s} value={s}>From {s}</option>)}
      </select>
      <select value={v.country} onChange={(e) => onChange({ ...v, country: e.target.value })} aria-label="Visitor is in" className={pill}>
        <option value="">Anywhere</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c} suppressHydrationWarning>In {n}</option>)}
      </select>
      <select value={v.device ?? "phone"} onChange={(e) => onChange({ ...v, device: e.target.value as "phone" | "computer" })} aria-label="Visitor is using" className={pill}>
        <option value="phone">On a phone</option><option value="computer">On a computer</option>
      </select>
      <label className={cx(pill, "inline-flex cursor-pointer items-center gap-1.5")}>
        <input type="checkbox" checked={v.returning} onChange={(e) => onChange({ ...v, returning: e.target.checked })} className="accent-[#FF5A36]" /> Been here before
      </label>
      <span className="w-full text-center text-xs text-muted">{matched ? `${matched} ${matched === 1 ? "rule changes" : "rules change"} what this visitor sees` : "No rules apply to this visitor"}</span>
    </div>
  );
}

/** The Smart tab of the editor: rules written as sentences. */
export function SmartPanel({
  rules, onRules, blocks, suggestion, cap, theme, onSaveRule, matchedIds, message, onDismissMessage,
}: {
  rules: SmartRule[]; onRules: (r: SmartRule[]) => void; blocks: BlockRow[]; suggestion: { source: string; pct: number } | null; cap: number | null;
  /** saves right now and says what went wrong (null when it saved); the rule window stays open on a problem */
  onSaveRule?: (next: SmartRule[]) => Promise<string | null>;
  /** the rules that apply to the visitor being previewed */
  matchedIds?: string[];
  /** something to tell the owner about the last save (a problem, or a rule that was tidied) */
  message?: { kind: "error" | "info"; text: string } | null; onDismissMessage?: () => void;
  /** the page's theme, so a message's preview looks the way it will on the page */
  theme?: PageRow["theme"];
}) {
  const [editing, setEditing] = useState<SmartRule | null>(null);
  const plan = usePlanLock();
  const label = (id: string) => { const b = blocks.find((x) => x.id === id); return b ? blockLabel(b) : "a card that was deleted"; };
  const limit = Math.min(cap ?? MAX_RULES, MAX_RULES);
  const full = rules.length >= limit;
  const over = cap !== null && rules.length > cap;
  const notes = ruleNotes(rules, blocks.filter((b) => b.visible !== false).map((b) => b.id));
  const save = async (r: SmartRule): Promise<string | null> => {
    const next = rules.some((x) => x.id === r.id) ? rules.map((x) => (x.id === r.id ? r : x)) : [...rules, r];
    if (onSaveRule) {
      const err = await onSaveRule(next);
      if (err) return err;
    } else onRules(next);
    setEditing(null);
    return null;
  };
  const move = (n: number, d: -1 | 1) => {
    const next = [...rules];
    [next[n], next[n + d]] = [next[n + d], next[n]];
    onRules(next);
  };
  const hit = matchedIds ? rules.filter((x) => matchedIds.includes(x.id)) : [];

  return (
    <div className="space-y-4">
      <p className="text-[13px] leading-relaxed text-muted">Show different things to different visitors. Rules only change what they see, never your page itself. If two rules disagree, the one higher up is used first.</p>

      <SmartPausedNotice count={pausedCount(rules)} />

      {message && (
        <div role={message.kind === "error" ? "alert" : "status"} className={cx("flex items-start gap-2 rounded-xl p-3 text-xs font-medium", message.kind === "error" ? "bg-danger/10 text-danger" : "bg-app text-ink")}>
          <span className="min-w-0 flex-1">{message.text}</span>
          {onDismissMessage && <button type="button" aria-label="Dismiss" onClick={onDismissMessage} className="shrink-0"><X size={14} /></button>}
        </div>
      )}

      {hit.length > 0 && (
        <div className="rounded-2xl border border-accent bg-accent-soft p-3.5">
          <p className="text-[12px] font-semibold">This visitor gets</p>
          <ul className="mt-1 space-y-0.5 text-xs leading-relaxed">
            {hit.map((x) => <li key={x.id}><b>Rule {rules.indexOf(x) + 1}:</b> {x.then.map((a) => a.t === "greeting" ? "says a greeting" : a.t === "pin" ? `pins ${label(a.v)}` : `hides ${label(a.v)}`).join(", ")}</li>)}
          </ul>
        </div>
      )}

      {rules.map((r, n) => (
        <article key={r.id} className={cx("rounded-2xl border bg-surface p-4", matchedIds?.includes(r.id) ? "border-accent ring-1 ring-accent" : "border-line", !r.enabled && "opacity-60")}>
          <div className="mb-2 flex items-center gap-2">
            <span className="text-xs font-semibold text-muted">Rule {n + 1}</span>
            {matchedIds?.includes(r.id) && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">Matches this visitor</span>}
            <span className="flex-1" />
            <button type="button" aria-label={`Move rule ${n + 1} up`} disabled={n === 0} onClick={() => move(n, -1)} className="rounded-lg p-1.5 text-muted hover:bg-app hover:text-ink disabled:opacity-30"><ArrowUp size={15} /></button>
            <button type="button" aria-label={`Move rule ${n + 1} down`} disabled={n === rules.length - 1} onClick={() => move(n, 1)} className="rounded-lg p-1.5 text-muted hover:bg-app hover:text-ink disabled:opacity-30"><ArrowDown size={15} /></button>
            <Switch on={r.enabled} onChange={(v) => onRules(rules.map((x) => (x.id === r.id ? { ...x, enabled: v } : x)))} label={r.enabled ? "Turn off" : "Turn on"} />
            <button type="button" aria-label="Delete rule" onClick={() => onRules(rules.filter((x) => x.id !== r.id))} className="rounded-lg p-1.5 text-muted hover:bg-app hover:text-danger"><Trash2 size={15} /></button>
          </div>
          <button type="button" onClick={() => setEditing(r)} className="block w-full space-y-1.5 text-left text-[14px] leading-relaxed">
            <p>When someone {r.when.length === 0 ? <Chip>visits</Chip> : r.when.map((c, i) => <span key={i}>{i > 0 && " and "}<Chip>{condText(c).replace(/^Comes from/, "comes from").replace(/^Is in/, "is in").replace(/^Has visited before/, "has visited before").replace(/^First visit/, "is here for the first time")}</Chip></span>)}</p>
            {r.then.map((a, i) => (
              <div key={i}>
                <p>{i === 0 ? "then " : "and "}{a.t === "greeting" ? <>say <b className="font-semibold">“{a.v}”</b></> : a.t === "pin" ? <>pin <b className="font-semibold">{label(a.v)}</b> to the top</> : <>hide <b className="font-semibold">{label(a.v)}</b></>}</p>
                {/* how the message will look on the page */}
                {a.t === "greeting" && theme && a.v.trim() && (
                  <div className="mt-2 rounded-xl p-2.5" style={{ background: theme.bg }}><SmartMessage text={a.v} s={a.s} theme={theme} /></div>
                )}
              </div>
            ))}
            <span className="block pt-1 text-xs font-semibold text-accent">Edit rule</span>
          </button>
          {neverMatchReason(r.when) && <p className="mt-2 text-xs font-medium text-danger">{neverMatchReason(r.when)}</p>}
          {(notes[r.id] ?? []).map((t) => <p key={t} className="mt-2 text-xs font-medium text-muted">{t}</p>)}
        </article>
      ))}

      {rules.length === 0 && cap !== 0 && (
        <div className="rounded-2xl border border-dashed border-line px-5 py-8 text-center">
          <Sparkles className="mx-auto text-accent" size={22} />
          <p className="mt-2 text-sm font-semibold">No rules yet</p>
          <p className="mx-auto mt-1 max-w-xs text-xs text-muted">Example: when someone comes from TikTok, say hello and pin your newest video.</p>
        </div>
      )}

      {cap === 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-line bg-app p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-surface text-ink"><PlanIcon name="smart" size={18} /></span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">{lockTitle("smartRules")} <LockTag tag="Pro" /></p>
              <p className="mt-1 text-xs leading-[18px] text-muted">{over && pausedCount(rules) === 0 ? "Your rules are paused and kept safe. Upgrade to Pro to switch them back on and add more." : LOCKS.smartRules.reason}</p>
            </div>
          </div>
          <LockTrigger lock="smartRules" className="hit inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-[13px] font-semibold text-white hover:brightness-95"><Lock size={15} strokeWidth={2.4} aria-hidden /> {lockButton("smartRules", plan?.plan ?? "free")}</LockTrigger>
        </div>
      ) : full ? (
        <div className="rounded-2xl bg-app p-4">
          {over ? (
            <p className="text-sm font-semibold">You have {rules.length} rules but your plan includes {cap}. The extra ones are paused and kept safe. Remove some to add new ones.</p>
          ) : cap === null || cap >= MAX_RULES ? (
            <p className="text-sm font-semibold">You’re using the most rules we allow ({MAX_RULES}).</p>
          ) : (
            <p className="text-sm font-semibold">You have used all {cap} {cap === 1 ? "rule" : "rules"}. Remove one to add a new one.</p>
          )}
        </div>
      ) : (
        <button onClick={() => setEditing({ id: newRuleId(), enabled: true, when: [], then: [] })}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-semibold text-white hover:brightness-95"><Plus size={17} /> Add a rule</button>
      )}

      {suggestion && !full && !rules.some((r) => r.when.some((c) => c.t === "source" && c.v === suggestion.source)) && (
        <div className="flex items-center gap-3 rounded-2xl bg-accent-soft p-3.5">
          <Sparkles size={18} className="shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-[13px]"><b>Idea:</b> {suggestion.pct}% of your visitors come from {suggestion.source}. Say hello to them?</p>
          <button type="button" onClick={() => onRules([...rules, { id: newRuleId(), enabled: true, when: [{ t: "source", v: suggestion.source }], then: [{ t: "greeting", v: `Hey ${suggestion.source} 👋 great to see you here` }] }])}
            className="shrink-0 rounded-xl bg-surface px-3 py-1.5 text-xs font-semibold text-accent">Use</button>
        </div>
      )}

      {rules.length > 0 && (
        <div className="rounded-2xl border border-line bg-app p-3.5">
          <p className="text-[12px] font-semibold">Test a rule</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">Use <b>Viewing as</b> above to preview any visitor. To try it for real, open your page with <b>?ref=tiktok</b> on the end. Country and “been here before” rules fire on their own.</p>
        </div>
      )}

      <p className="text-xs leading-relaxed text-muted">We work out where visitors come from using the link they tapped, the app they opened it in, and where they clicked from. Some apps (like WhatsApp on iPhone) hide this, so for those share your page link with <b>?ref=whatsapp</b> on the end. We never store anyone’s IP address.</p>

      {editing && <RuleModal rule={editing} blocks={blocks} theme={theme} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-lg bg-ink px-2 py-0.5 text-[13px] font-semibold text-white">{children}</span>;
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
  { key: "source", label: "Comes from…" }, { key: "country", label: "Is in…" }, { key: "returning", label: "Has visited before" }, { key: "device", label: "Is on a phone or computer" },
  { key: "before", label: "Before a date" }, { key: "after", label: "After a date" },
];
const ACTION_KINDS: { key: Action["t"]; label: string }[] = [
  { key: "greeting", label: "Show a greeting" }, { key: "pin", label: "Put a card at the top" }, { key: "hide", label: "Hide a card" },
];

/** Dates are picked and shown in West Africa time (Lagos, UTC+1 all year), whatever the browser's own time zone. */
const toLocal = (iso: string) => {
  const d = new Date(iso); if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() + 3_600_000).toISOString().slice(0, 16);
};
const fromLocal = (v: string) => new Date(`${v}:00+01:00`);

function RuleModal({ rule, blocks, theme, onClose, onSave }: { rule: SmartRule; blocks: BlockRow[]; theme?: PageRow["theme"]; onClose: () => void; onSave: (r: SmartRule) => Promise<string | null> }) {
  const [when, setWhen] = useState<Cond[]>(rule.when);
  const [then, setThen] = useState<Action[]>(rule.then.length ? rule.then : [{ t: "greeting", v: "" }]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const never = neverMatchReason(when);
  const first = blocks[0]?.id ?? "";
  const box = useRef<HTMLDivElement>(null);
  useModal(true, box, onClose);

  const addCond = (t: Cond["t"]) => {
    const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const c: Cond = t === "source" ? { t, v: SOURCES[0] } : t === "country" ? { t, v: "NG" } : t === "returning" ? { t, v: "yes" } : t === "device" ? { t, v: "phone" } : { t, v: soon };
    if (when.length >= MAX_CONDS) return setErr(`A rule can have up to ${MAX_CONDS} conditions. Make a second rule for the rest.`);
    setErr("");
    setWhen([...when, c]);
  };
  const addAction = (t: Action["t"]) => then.length >= MAX_ACTIONS ? setErr(`A rule can do up to ${MAX_ACTIONS} things. Make a second rule for the rest.`) : setThen([...then, t === "greeting" ? { t, v: "" } : { t, v: first }]);

  const submit = async () => {
    if (busy) return;
    if (!then.length) return setErr("Add at least one thing to show.");
    if (then.some((a) => a.t === "greeting" && !a.v.trim())) return setErr("Write the greeting, or remove it.");
    setErr("");
    setBusy(true);
    let msg: string | null;
    try { msg = await onSave({ ...rule, when, then }); } catch { msg = whyFailed("save that rule"); }
    setBusy(false);
    if (msg) setErr(msg);
  };

  return (
    <div data-scroll-hint className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ink/45 p-4 pt-[6vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label="Smart page rule" className="w-full max-w-[640px] rounded-[24px] bg-surface p-6 shadow-2xl sm:p-7">
        <div className="mb-4 flex items-center"><h2 className="flex-1 font-display text-xl font-bold">{rule.then.length ? "Edit rule" : "New rule"}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 hover:bg-app"><X size={20} /></button></div>

        <section className="rounded-2xl bg-app p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="rounded-md bg-ink px-2 py-0.5 text-xs font-bold text-white">IF</span> the visitor…</p>
          <div className="space-y-2">
            {when.length === 0 && <p className="text-[13px] text-muted">Any visitor. Add a condition to narrow it down.</p>}
            {when.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-28 shrink-0 text-[13px] font-semibold">{c.t === "source" ? "Comes from" : c.t === "country" ? "Is in" : c.t === "returning" || c.t === "device" ? "" : c.t === "before" ? "Before" : "After"}</span>
                <div className="min-w-0 flex-1">
                  {c.t === "source" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "source", v: e.target.value } : x)))}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select>}
                  {c.t === "country" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "country", v: e.target.value } : x)))}>{COUNTRIES.map(([k, n]) => <option key={k} value={k} suppressHydrationWarning>{n}</option>)}</select>}
                  {c.t === "returning" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "returning", v: e.target.value as "yes" | "no" } : x)))}><option value="yes">Has visited before</option><option value="no">Is here for the first time</option></select>}
                  {c.t === "device" && <select className={input} value={c.v} onChange={(e) => setWhen(when.map((x, j) => (j === i ? { t: "device", v: e.target.value as "phone" | "computer" } : x)))}><option value="phone">Is on a phone</option><option value="computer">Is on a computer</option></select>}
                  {(c.t === "before" || c.t === "after") && <input type="datetime-local" className={input} value={toLocal(c.v)} onChange={(e) => { const d = fromLocal(e.target.value); if (!Number.isNaN(d.getTime())) setWhen(when.map((x, j) => (j === i ? { t: c.t, v: d.toISOString() } as Cond : x))); }} />}
                </div>
                <button type="button" aria-label="Remove condition" onClick={() => setWhen(when.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-ink"><X size={16} /></button>
              </div>
            ))}
          </div>
          {never && <p role="alert" className="mt-3 text-xs font-medium text-danger">{never}</p>}
          {when.some((c) => c.t === "returning") && <p className="mt-3 text-xs leading-relaxed text-muted">Only visitors who accepted cookies are counted as returning. Everyone else counts as new.</p>}
          {when.some((c) => c.t === "country") && <p className="mt-3 text-xs leading-relaxed text-muted">Based on the visitor’s network, so it can be wrong for people using a VPN.</p>}
          {when.some((c) => c.t === "before" || c.t === "after") && <p className="mt-3 text-xs leading-relaxed text-muted">Times are West Africa time (Lagos).</p>}
          <Adder label="Add condition" options={COND_KINDS} onPick={(k) => addCond(k as Cond["t"])} />
        </section>

        <section className="mt-3 rounded-2xl bg-accent-soft p-4">
          <p className="mb-3 flex items-center gap-2 text-sm font-semibold"><span className="rounded-md bg-accent px-2 py-0.5 text-xs font-bold text-white">THEN</span> show…</p>
          <div className="space-y-2">
            {then.map((a, i) => (
              <div key={i} className="rounded-xl bg-surface p-2.5">
              <div className="flex items-center gap-2">
                <span className="w-28 shrink-0 pl-1 text-[13px] font-semibold text-muted">{a.t === "greeting" ? "Greeting" : a.t === "pin" ? "Pin to top" : "Hide"}</span>
                {a.t === "greeting"
                  ? <input className={input} value={a.v} maxLength={140} placeholder="Hey TikTok, here's the video you came from" onChange={(e) => setThen(then.map((x, j) => (j === i ? { ...x, t: "greeting", v: e.target.value } as Action : x)))} />
                  : <select className={input} value={a.v} onChange={(e) => setThen(then.map((x, j) => (j === i ? { t: a.t, v: e.target.value } as Action : x)))}>
                      {blocks.map((b) => <option key={b.id} value={b.id}>{blockLabel(b)}</option>)}
                    </select>}
                <button type="button" aria-label="Remove action" onClick={() => setThen(then.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-ink"><X size={16} /></button>
              </div>
              {a.t === "greeting" && (
                <MessageStyle text={a.v} s={a.s ?? {}} theme={theme}
                  onChange={(st) => setThen(then.map((x, j) => (j === i ? { t: "greeting", v: a.v, s: st } : x)))} />
              )}
              </div>
            ))}
          </div>
          <Adder label="Add action" options={ACTION_KINDS.filter((k) => k.key === "greeting" || blocks.length > 0)} onPick={(k) => addAction(k as Action["t"])} />
        </section>

        {err && <p role="alert" className="mt-3 text-xs font-medium text-danger">{err}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-5 py-3 text-sm font-semibold hover:bg-app">Cancel</button>
          <button type="button" onClick={submit} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-ink px-6 py-3 text-sm font-semibold text-white disabled:opacity-70">{busy && <Loader2 className="animate-spin" size={14} />}{busy ? "Saving…" : "Save rule"}</button>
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

/**
 * "Message style" under a Smart message (Figma: rule dialog): a live preview in
 * the page's own colours, then the look, size, alignment, colours and font.
 * Nothing chosen means it follows the theme.
 */
const MSG_LOOKS: [NonNullable<MsgStyle["look"]>, string][] = [["soft", "Soft"], ["solid", "Solid"], ["outline", "Outline"], ["dark", "Dark"], ["plain", "Plain text"]];
const MSG_BG = ["#FF5A36", "#14130F", "#FFFFFF", "#FFE9E3", "#1ED760", "#3B82F6", "#8B5CF6", "#F59E0B"];
const MSG_FG = ["#14130F", "#FFFFFF", "#FF5A36", "#3B82F6"];

function MessageStyle({ text, s, theme, onChange }: { text: string; s: MsgStyle; theme?: PageRow["theme"]; onChange: (s: MsgStyle) => void }) {
  const set = (p: Partial<MsgStyle>) => {
    const next: MsgStyle = { ...s, ...p };
    for (const k of Object.keys(next) as (keyof MsgStyle)[]) if (!next[k]) delete next[k];
    onChange(next);
  };
  const chip = (on: boolean) => cx("min-h-9 rounded-full px-3 text-[13px] font-semibold", on ? "bg-ink text-white" : "border border-line bg-surface hover:bg-app");
  const row = "flex flex-wrap items-center gap-1.5";
  const label = "w-full text-xs font-semibold text-muted sm:w-20";
  const dot = (c: string, on: boolean, pick: () => void, name: string) => (
    <button key={c} type="button" onClick={pick} aria-label={name} aria-pressed={on}
      className={cx("h-8 w-8 rounded-full border", on ? "ring-2 ring-ink ring-offset-2" : "border-line")} style={{ background: c }} />
  );
  return (
    <div className="mt-3 space-y-3 border-t border-line pt-3">
      <p className="text-[13px] font-semibold">Message style <span className="font-normal text-muted">leave it to follow your page</span></p>
      {theme && (
        <div className="rounded-xl p-3" style={{ background: theme.bg }}>
          <SmartMessage text={text.trim() || "Your message shows here"} s={s} theme={theme} />
        </div>
      )}
      <div className={row}><span className={label}>Look</span>
        {MSG_LOOKS.map(([k, l]) => <button key={k} type="button" onClick={() => set({ look: k === "soft" ? undefined : k })} aria-pressed={(s.look ?? "soft") === k} className={chip((s.look ?? "soft") === k)}>{l}</button>)}
      </div>
      <div className={row}><span className={label}>Size</span>
        {([["s", "Small"], ["m", "Medium"], ["l", "Large"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => set({ size: k === "m" ? undefined : k })} aria-pressed={(s.size ?? "m") === k} className={chip((s.size ?? "m") === k)}>{l}</button>)}
      </div>
      <div className={row}><span className={label}>Align</span>
        {([["left", "Left"], ["centre", "Centre"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => set({ align: k === "left" ? undefined : k })} aria-pressed={(s.align ?? "left") === k} className={chip((s.align ?? "left") === k)}>{l}</button>)}
      </div>
      {s.look !== "plain" && (
        <div className={row}><span className={label}>Background</span>
          <button type="button" onClick={() => set({ bg: undefined })} aria-pressed={!s.bg} className={chip(!s.bg)}>Theme</button>
          {MSG_BG.map((c) => dot(c, s.bg?.toLowerCase() === c.toLowerCase(), () => set({ bg: c }), `Background ${c}`))}
          <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full border border-line" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }} aria-label="Pick any background colour">
            <input type="color" value={s.bg ?? "#ffffff"} onChange={(e) => set({ bg: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
      )}
      <div className={row}><span className={label}>Text</span>
        <button type="button" onClick={() => set({ fg: undefined })} aria-pressed={!s.fg} className={chip(!s.fg)}>Theme</button>
        {MSG_FG.map((c) => dot(c, s.fg?.toLowerCase() === c.toLowerCase(), () => set({ fg: c }), `Text ${c}`))}
        <label className="relative h-8 w-8 cursor-pointer overflow-hidden rounded-full border border-line" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }} aria-label="Pick any text colour">
          <input type="color" value={s.fg ?? "#14130F"} onChange={(e) => set({ fg: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      <div className={row}><span className={label}>Font</span>
        <select value={s.font ?? ""} onChange={(e) => set({ font: e.target.value || undefined })} aria-label="Font" className="min-h-9 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold">
          <option value="">Theme font</option>
          {Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
      </div>
    </div>
  );
}
