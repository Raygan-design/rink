"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { CreditCard, Globe, LogOut, User } from "lucide-react";
import { connectGoogle, signOut } from "@/app/(auth)/actions";
import { deleteAccount, sendPasswordLink, type SettingsState } from "@/app/dashboard/settings/actions";
import { GoogleIcon } from "@/components/GoogleIcon";
import { BillingPlans } from "@/components/settings/BillingPlans";
import type { Currency } from "@/lib/currency";
import { cx } from "@/lib/utils";

/**
 * The moving parts of Settings (Figma D6 on a computer, Phone · Settings on a
 * phone). Every "Change" opens a small form in place.
 */

type Act = (s: SettingsState, f: FormData) => Promise<SettingsState>;
const none: SettingsState = {};
const noop: Act = async () => ({ message: "Sample data: nothing was changed." });
const btn = "inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold hover:bg-app disabled:opacity-60";

function Note({ s, className }: { s: SettingsState; className?: string }) {
  if (s.error) return <p role="alert" className={cx("text-xs font-medium text-danger", className)}>{s.error}</p>;
  if (s.message) return <p className={cx("text-xs font-medium text-ok", className)}>{s.message}</p>;
  return null;
}

/** Open/close plus the form's result; closes itself once the change is saved. */
function useEdit(action: Act) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState(action, none);
  useEffect(() => { if (state.message) setOpen(false); }, [state]);
  return { open, setOpen, state, run, pending };
}

export interface FieldProps {
  label: string;
  /** what the phone list calls it, when different */
  phoneLabel?: string;
  value: string;
  name: string;
  action: Act;
  type?: string;
  maxLength?: number;
  /** text in front of the box, e.g. "rinkbio.com/" */
  prefix?: string;
  /** said above the box while changing it */
  warn?: string;
  demo?: boolean;
}

function EditForm({ f, e, phone }: { f: FieldProps; e: ReturnType<typeof useEdit>; phone?: boolean }) {
  const start = f.prefix && f.value.startsWith(f.prefix) ? f.value.slice(f.prefix.length) : f.value;
  return (
    <form action={e.run} className={cx("flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2", phone && "px-4 pb-3.5")}>
      {f.warn && <p className="w-full text-xs text-muted">{f.warn}</p>}
      <span className="flex min-w-0 flex-1 items-center rounded-xl border border-ink bg-surface px-3 py-2.5 text-sm">
        {f.prefix && <span className="shrink-0 text-muted">{f.prefix}</span>}
        <input name={f.name} type={f.type ?? "text"} defaultValue={start} maxLength={f.maxLength} autoFocus required aria-label={f.label}
          className="min-w-0 flex-1 bg-transparent outline-none" />
      </span>
      <button disabled={e.pending} className="text-[13px] font-semibold text-accent disabled:opacity-60">{e.pending ? "Saving…" : "Save"}</button>
      <button type="button" onClick={() => e.setOpen(false)} className="text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
    </form>
  );
}

/** Computer: "Name  [Ayo Rivers]  Change". */
export function FieldRow(f: FieldProps) {
  const e = useEdit(f.demo ? noop : f.action);
  return (
    <div>
      <div className="flex items-center gap-3 py-1">
        <span className="w-[120px] shrink-0 text-[13px] font-semibold">{f.label}</span>
        {e.open ? <EditForm f={f} e={e} /> : (
          <>
            <span className="min-w-0 flex-1 truncate rounded-xl border border-line bg-app px-3 py-2.5 text-sm">{f.value}</span>
            <button type="button" onClick={() => e.setOpen(true)} className="w-[49px] shrink-0 text-left text-[13px] font-semibold text-accent hover:underline">Change</button>
          </>
        )}
      </div>
      <Note s={e.state} className="pl-[132px] pt-1" />
    </div>
  );
}

/** Phone: a row in a list, "Your link / rinkbio.com/ayo  ›", opening the same form underneath. */
export function FieldItem(f: FieldProps) {
  const e = useEdit(f.demo ? noop : f.action);
  return (
    <div>
      <button type="button" onClick={() => e.setOpen(!e.open)} aria-expanded={e.open} className="flex w-full items-center gap-2.5 px-4 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{f.phoneLabel ?? f.label}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">{f.value}</span>
        </span>
        <span aria-hidden className="text-base text-muted">›</span>
      </button>
      {e.open && <EditForm f={f} e={e} phone />}
      <Note s={e.state} className="px-4 pb-3" />
    </div>
  );
}

/** Password: computer row, or a phone list item that offers to email a link. */
export function PasswordField({ lastChanged, hasPassword, phone, demo }: { lastChanged: string | null; hasPassword: boolean; phone?: boolean; demo?: boolean }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<SettingsState>(none);
  const [open, setOpen] = useState(false);
  const send = () => start(async () => setState(demo ? { message: "Sample data: no email was sent." } : await sendPasswordLink()));
  const label = hasPassword ? "Change password" : "Set a password";
  if (phone) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2.5 px-4 py-3.5 text-left">
          <span className="min-w-0 flex-1 text-sm font-semibold">Password</span>
          <span aria-hidden className="text-base text-muted">›</span>
        </button>
        {open && (
          <div className="flex items-center gap-3 px-4 pb-3.5">
            <p className="flex-1 text-xs text-muted">{lastChanged ? `Last changed ${lastChanged}. ` : ""}We email you a link to {hasPassword ? "change" : "set"} it.</p>
            <button type="button" disabled={pending} onClick={send} className={btn}>{pending ? "Sending…" : "Send link"}</button>
          </div>
        )}
        <Note s={state} className="px-4 pb-3" />
      </div>
    );
  }
  return (
    <div>
      <div className="flex items-center gap-3 py-1">
        <span className="w-[120px] shrink-0 text-[13px] font-semibold">Password</span>
        <span className="min-w-0 flex-1 truncate text-[13px] text-muted">{hasPassword ? (lastChanged ? `Last changed ${lastChanged}` : "Set") : "You sign in with Google"}</span>
        <button type="button" disabled={pending} onClick={send} className={btn}>{pending ? "Sending…" : label}</button>
      </div>
      <Note s={state} className="pl-[132px] pt-1" />
    </div>
  );
}

/** Sign in with Google: connect it, or say it is on. */
export function GoogleField({ connected, phone, demo }: { connected: boolean; phone?: boolean; demo?: boolean }) {
  const sub = connected ? "On. Sign in with Google or email" : "Sign in faster next time";
  const action = connected ? null : (
    <form action={demo ? undefined : connectGoogle}>
      <button type={demo ? "button" : "submit"} className={phone ? "rounded-[10px] bg-ink px-3.5 py-2 text-xs font-semibold text-white hover:bg-ink/90" : btn}>{phone ? "Connect" : "Connect Google"}</button>
    </form>
  );
  if (phone) {
    return (
      <div className="flex items-center gap-[11px] px-4 py-3.5">
        <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] border border-line bg-surface"><GoogleIcon size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">Google</span>
          <span className="mt-0.5 block truncate text-xs text-muted">{sub}</span>
        </span>
        {action}
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="w-[120px] shrink-0 text-[13px] font-semibold">Google</span>
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate text-[13px] text-muted"><GoogleIcon size={16} /> {sub}</span>
      {action}
    </div>
  );
}

export interface Usage { label: string; used: number; of: number | null }

/**
 * The Plan card: the plan, what is used, and "Compare plans", which shows the
 * plans under it. Opens by itself when you arrive from "See plans".
 */
export function PlanCard({ plan, usage, open: first, currency }: { plan: string; usage: Usage[]; open: boolean; currency: Currency }) {
  const [open, setOpen] = useState(first);
  useEffect(() => {
    if (first) document.getElementById("plan")?.scrollIntoView({ block: "start" });
  }, [first]);
  const n = (x: number) => new Intl.NumberFormat("en-US").format(x);
  return (
    <section id="plan" className="scroll-mt-[92px]">
      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold leading-[19px]">Plan</h2>
          <span className="rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold leading-[15px]">{plan}</span>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={cx(btn, "ml-auto")}>{open ? "Hide plans" : "Compare plans"}</button>
        </div>
        {usage.map((u) => {
          const full = u.of !== null && u.used >= u.of;
          return (
            <div key={u.label} className="flex flex-col gap-1.5">
              <div className="flex text-[13px]">
                <span className="flex-1 font-medium">{u.label}</span>
                <span className={cx("font-semibold", full && "text-[#C2371A]")}>{u.of === null ? `${n(u.used)} · no limit` : `${n(u.used)} of ${n(u.of)}`}</span>
              </div>
              <span className="block h-1.5 rounded-[3px] bg-subtle">
                {u.of !== null && <i className={cx("block h-full rounded-[3px]", full ? "bg-[#C99A00]" : "bg-accent")} style={{ width: `${Math.min(100, (u.used / Math.max(1, u.of)) * 100)}%` }} />}
              </span>
            </div>
          );
        })}
        <p className="text-xs text-muted">Paid plans are coming soon. You will pay in cedis, naira or dollars, with mobile money or card.</p>
      </div>
      {open && <div className="mt-4"><BillingPlans narrow currency={currency} /></div>}
    </section>
  );
}

/** Phone: the dark plan card. Tap it to see the plans. */
export function PhonePlan({ plan, line, open: first, currency }: { plan: string; line: string; open: boolean; currency: Currency }) {
  const [open, setOpen] = useState(first);
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full rounded-[18px] bg-ink p-[18px] text-left text-white">
        <span className="flex items-center">
          <span className="flex-1 font-display text-base font-bold">{plan} plan</span>
          <span className="rounded-full bg-[#33312C] px-[11px] py-[5px] text-[11px] font-bold leading-[13px] text-[#A9A79E]">Current</span>
        </span>
        <span className="mt-2.5 block text-[13px] text-[#A9A79E]">{line}</span>
      </button>
      {open && <div className="mt-3.5"><BillingPlans narrow currency={currency} /></div>}
    </div>
  );
}

/** Computer: the list on the left. Highlights the part of the page you are looking at. */
export function SettingsNav({ demo }: { demo?: boolean }) {
  const items = [
    { id: "account", label: "Account", Icon: User },
    { id: "plan", label: "Plan and billing", Icon: CreditCard },
    { id: "domain", label: "Your domain", Icon: Globe },
  ];
  const [on, setOn] = useState("account");
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((x): x is HTMLElement => !!x);
    const spy = () => {
      let cur = "account";
      for (const el of els) if (el.getBoundingClientRect().top < 160) cur = el.id;
      // at the bottom of the page the last section counts, even if it is short
      if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) cur = els[els.length - 1]?.id ?? cur;
      setOn(cur);
    };
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const item = "flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-sm";
  return (
    <nav className="sticky top-[92px] flex w-[200px] shrink-0 flex-col gap-1">
      {items.map(({ id, label, Icon }) => (
        <a key={id} href={`#${id}`} aria-current={on === id ? "true" : undefined}
          className={cx(item, on === id ? "border border-line bg-surface font-semibold" : "font-medium text-muted hover:text-ink")}>
          <Icon size={17} strokeWidth={1.9} className={on === id ? "text-ink" : "text-muted"} /> {label}
        </a>
      ))}
      <form action={demo ? undefined : signOut}>
        <button type={demo ? "button" : "submit"} className={cx(item, "font-medium text-danger hover:bg-[#FEF3F2]")}>
          <LogOut size={17} strokeWidth={1.9} /> Log out
        </button>
      </form>
    </nav>
  );
}

/** Phone: Log out, as a list row. */
export function LogOutItem({ demo }: { demo?: boolean }) {
  return (
    <form action={demo ? undefined : signOut}>
      <button type={demo ? "button" : "submit"} className="block w-full px-4 py-3.5 text-left text-sm font-semibold">Log out</button>
    </form>
  );
}

/** Delete account, with the name typed again to be sure. Card on a computer, list row on a phone. */
export function DeleteAccount({ username, phone, demo }: { username: string; phone?: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(demo ? noop : deleteAccount, none);
  const form = open && (
    <form action={action} className={cx("flex flex-wrap items-end gap-3", phone ? "px-4 pb-3.5" : "mt-1")}>
      <label className="min-w-[200px] flex-1">
        <span className="mb-1.5 block text-xs font-semibold">Type <b>{username}</b> to confirm</span>
        <input name="confirm" autoComplete="off" className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm focus:border-ink" />
      </label>
      <button disabled={pending} className="h-[42px] rounded-[10px] bg-danger px-4 text-[13px] font-semibold text-white disabled:opacity-60">{pending ? "Deleting…" : "Delete for good"}</button>
      <button type="button" onClick={() => setOpen(false)} className="h-[42px] px-1 text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
      <Note s={state} className="w-full" />
    </form>
  );
  if (phone) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full px-4 py-3.5 text-left text-sm font-semibold text-danger">Delete account</button>
        {open && <p className="px-4 pb-2 text-xs text-muted">Removes your page, cards, links and all click history. This cannot be undone.</p>}
        {form}
      </div>
    );
  }
  return (
    <section id="delete" className="flex flex-col items-start gap-2 rounded-[20px] border border-[#F3C9C2] p-5">
      <h2 className="text-[15px] font-semibold text-danger">Delete account</h2>
      <p className="text-[13px] text-muted">Removes your page, cards, links and all click history. This cannot be undone.</p>
      {!open && <button type="button" onClick={() => setOpen(true)} className={btn}>Delete my account</button>}
      {form}
    </section>
  );
}
