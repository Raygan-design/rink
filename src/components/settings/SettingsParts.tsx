"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useModal } from "@/components/useModal";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bell, Check, ClipboardPaste, Copy, Download, CreditCard, Eye, EyeOff, Globe, LogOut, Mail, ShieldCheck, User, X } from "lucide-react";
import { connectGoogle } from "@/app/(auth)/actions";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { LogOutDialog } from "@/components/LogOutDialog";
import { reloginGoogle } from "@/app/(auth)/actions";
import { addPhone, cancelEmailChange, changeEmail, changePassword, deleteAccount, finishTwoStep, forgetDevices, newBackupCodes, resendEmailChange, sendPasswordLink, startTwoStep, stopTwoStep, verifyEmailCode, verifyPhone, type SettingsState, type TwoStepStart } from "@/app/dashboard/settings/actions";
import { maskEmail, maskPhone } from "@/lib/mask";
import { GoogleIcon } from "@/components/GoogleIcon";
import type { Currency } from "@/lib/currency";
import { bestSavingFor, PLANS, priceLabel } from "@/lib/plans";
import { cx, readableOn } from "@/lib/utils";
import { copyOrThrow } from "@/lib/copy";
import { DeleteAccountWarning } from "@/components/invoices/DeleteAccountWarning";

/**
 * The moving parts of Settings (Figma D6 on a computer, Phone · Settings on a
 * phone). Every "Change" opens a small window (a sheet on a phone).
 */

type Act = (s: SettingsState, f: FormData) => Promise<SettingsState>;
const none: SettingsState = {};
const noop: Act = async () => ({ message: "Sample data: nothing was changed." });
const btn = "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 text-[13px] font-semibold hover:bg-app disabled:opacity-60";

/**
 * The code out of whatever was pasted: "482137", "482 137", "Your code is 482137".
 * A run of 6 to 10 numbers wins; otherwise every digit in it (capped at 10).
 */
function pickCode(text: string) {
  const run = text.match(/\b\d{6,10}\b/);
  return (run ? run[0] : text.replace(/\D/g, "")).slice(0, 10);
}

/** A password box with an eye to show or hide what is typed (44px to tap). */
function PasswordInput({ className, what = "password", ...props }: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> & { what?: string }) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input {...props} type={show ? "text" : "password"} className={cx(className, "pr-12")} />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={`${show ? "Hide" : "Show"} ${what}`} aria-pressed={show}
        className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-muted hover:text-ink">
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </span>
  );
}

function Note({ s, className }: { s: SettingsState; className?: string }) {
  if (s.error) return <p role="alert" className={cx("text-xs font-medium text-danger", className)}>{s.error}</p>;
  if (s.message) return <p role="status" className={cx("text-xs font-medium text-ok-ink", className)}>{s.message}</p>;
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
  /** can't change it yet: says when it can (your link, once every 21 days) */
  locked?: string;
  demo?: boolean;
}

/**
 * "Change your name" / "Change your link" (Figma V3 · Change name, Change link): the same small window
 * as Change email (a sheet on a phone). The same save action as before; it closes once saved.
 */
function FieldModal({ f, e }: { f: FieldProps; e: ReturnType<typeof useEdit> }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  // focus moves in, Tab stays inside, Escape and Back close it, focus returns to the button that opened it
  useModal(mounted, box, () => e.setOpen(false));
  if (!mounted) return null;
  const start = f.prefix && f.value.startsWith(f.prefix) ? f.value.slice(f.prefix.length) : f.value;
  const what = (f.phoneLabel ?? f.label).toLowerCase().replace(/^(display |your )/, "");
  const intro = f.warn ?? (f.name === "name" ? "This is the name on your page and on your invoices." : undefined);
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Change your ${what}`}>
      <button type="button" aria-label="Close" onClick={() => e.setOpen(false)} className="absolute inset-0 bg-ink/40" />
      <div ref={box} className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[520px] sm:rounded-3xl sm:p-7">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <button type="button" onClick={() => e.setOpen(false)} aria-label="Close" className="absolute right-2.5 top-2.5 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>
        <form action={e.run} className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Change your {what}</h2>
            {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Your new {what}</span>
            <span className="flex h-12 items-center rounded-xl border border-ink bg-surface px-3.5 text-[15px]">
              {f.prefix && <span className="shrink-0 text-muted">{f.prefix}</span>}
              <input name={f.name} type={f.type ?? "text"} defaultValue={start} maxLength={f.maxLength} autoFocus required
                className="min-w-0 flex-1 bg-transparent outline-none" />
            </span>
          </label>
          {e.state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{e.state.error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => e.setOpen(false)} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Cancel</button>
            <button disabled={e.pending} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-60">{e.pending ? "Saving…" : `Save ${what}`}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

/** Computer: "Name  [Ayo Rivers]  Change". */
export function FieldRow(f: FieldProps) {
  const e = useEdit(f.demo ? noop : f.action);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">{f.label}</span>
        <span className="min-w-0 flex-1 truncate rounded-xl border border-line bg-app px-3 py-2.5 text-sm">{f.value}</span>
        <button type="button" onClick={() => e.setOpen(true)} disabled={!!f.locked}
          className="-my-2 min-h-11 w-[52px] shrink-0 text-left text-[13px] font-semibold text-accent hover:underline disabled:text-muted disabled:no-underline sm:min-h-0">Change</button>
      </div>
      {f.locked && !e.open && !e.state.message && <p className="pt-1 text-xs text-muted sm:pl-[132px]">{f.locked}</p>}
      <Note s={e.state} className="pt-1 sm:pl-[132px]" />
      {e.open && <FieldModal f={f} e={e} />}
    </div>
  );
}

/**
 * Email (Figma D6 · Change email): the row, and "Change" opens a small window (a sheet on
 * a phone) in three steps:
 * 1 · the new email and your password, 2 · the 6-digit code sent to the new email,
 * 3 · "Your email is changed".
 * It is one sitting: the window always starts at step 1, and closing it ends the change
 * (a change started earlier is never picked up again; they start fresh, with the password).
 */
export function EmailField({ email, hasPassword, demo }: { email: string; hasPassword: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Email</span>
        <span className="min-w-0 flex-1 truncate rounded-xl border border-line bg-app px-3 py-2.5 text-sm">{email}</span>
        <button type="button" onClick={() => setOpen(true)} className="-my-2 min-h-11 w-[52px] shrink-0 text-left text-[13px] font-semibold text-accent hover:underline sm:min-h-0">Change</button>
      </div>
      {open && <ChangeEmail current={email} hasPassword={hasPassword} demo={demo} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** For accounts that sign in with Google (no password): a fresh Google login is the proof it is them. */
function GoogleAgain() {
  return (
    <div className="rounded-xl bg-app px-3.5 py-3">
      <p className="text-xs text-muted">You sign in with Google, so we check it&apos;s you with a fresh Google login (it counts for 10 minutes).</p>
      <button formAction={reloginGoogle} formNoValidate className="mt-2 min-h-11 text-[13px] font-semibold text-accent">Log in with Google again</button>
    </div>
  );
}

function ChangeEmail({ current, hasPassword, demo, onClose: closed }: { current: string; hasPassword: boolean; demo?: boolean; onClose: () => void }) {
  const [state, run, pending] = useActionState(async (prev: SettingsState, fd: FormData) => {
    if (demo) return { message: "Sample data", sent: String(fd.get("email") ?? "you@example.com") };
    return changeEmail(prev, fd);
  }, none);
  const [again, resend, resending] = useActionState(async (): Promise<SettingsState> => demo ? { message: "Sample data: no email was sent." } : resendEmailChange(), none);
  const [checked, check, checking] = useActionState(async (prev: SettingsState, fd: FormData) => {
    if (demo) return /^\d{6,10}$/.test(String(fd.get("code") ?? "").replace(/\D/g, "")) ? { message: "Sample data", changed: "you@example.com" } : { error: "Type the numbers from the email." };
    return verifyEmailCode(prev, fd);
  }, none);
  // always starts at the beginning: a change is never picked up half-way
  const [step, setStep] = useState<"form" | "code" | "done">("form");
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [mounted, setMounted] = useState(false);
  const newEmail = state.sent ?? "";
  // closing the window ends the change, so the code stops working
  const onClose = () => { if (step === "code" && !demo) void cancelEmailChange(); closed(); };
  useEffect(() => setMounted(true), []);
  useEffect(() => { if (state.sent) { setStep("code"); setCode(""); setWait(45); } }, [state]);
  useEffect(() => { if (again.message) { setWait(45); setCode(""); } }, [again]);
  useEffect(() => { if (checked.changed) setStep("done"); }, [checked]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);
  const box = useRef<HTMLDivElement>(null);
  useModal(mounted, box, onClose);
  if (!mounted) return null;

  const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink";
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Change your email">
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-ink/40" />
      <div ref={box} className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[520px] sm:rounded-3xl sm:p-7">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-line sm:hidden" />
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2.5 top-2.5 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>

        {step === "form" && (
          <form action={run} className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Change your email</h2>
              <p className="mt-1 text-sm text-muted">You use it to log in and get messages from Rink.</p>
            </div>
            <div className="rounded-xl bg-app px-3.5 py-2.5">
              <span className="block text-xs text-muted">Current email</span>
              <span className="block truncate text-sm font-semibold">{current}</span>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">New email</span>
              <input name="email" type="email" required autoFocus autoComplete="email" placeholder="you@example.com" defaultValue={state.sent ?? ""} className={input} />
            </label>
            {hasPassword && (
              <label className="block">
                <span className="mb-1.5 flex text-[13px] font-semibold">Your password <span className="ml-auto font-normal text-muted">So we know it&apos;s you</span></span>
                <PasswordInput name="password" required autoComplete="current-password" className={input} />
              </label>
            )}
            {!hasPassword && !demo && <GoogleAgain />}
            <p className="text-xs text-muted">We&apos;ll send a code to your new email. Nothing changes until you type it here.</p>
            {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Cancel</button>
              <button disabled={pending} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Sending…" : "Send code"}</button>
            </div>
          </form>
        )}

        {step === "code" && (
          <form action={check} className="flex flex-col gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent"><Mail size={22} /></span>
            <div>
              <h2 className="font-display text-[24px] font-bold leading-tight">Type your code</h2>
              <p className="mt-1 text-sm text-muted">We sent a code to <b className="font-semibold text-ink">{maskEmail(newEmail)}</b>. It can take a minute. Check spam too.</p>
            </div>
            {/* one-time-code lets an iPhone offer the code from the email above the keyboard; paste works too */}
            <input name="code" value={code} onChange={(e) => setCode(pickCode(e.target.value))} onPaste={(e) => { e.preventDefault(); setCode(pickCode(e.clipboardData.getData("text"))); }}
              type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoCapitalize="off" autoCorrect="off" spellCheck={false}
              autoFocus required aria-label="Code from your email" placeholder="••••••"
              className="h-14 w-full rounded-xl border border-line bg-surface text-center font-display text-[28px] font-bold tracking-[0.5em] outline-none placeholder:text-line focus:border-ink" />
            <button type="button" onClick={async () => { try { const c = pickCode(await navigator.clipboard.readText()); if (c) setCode(c); } catch { /* clipboard not allowed: they can still paste into the box */ } }}
              className="-mt-2 inline-flex min-h-11 w-fit items-center gap-1.5 self-end text-[13px] font-semibold text-accent hover:underline"><ClipboardPaste size={15} /> Paste code</button>
            {(checked.error || again.error) && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{checked.error ?? again.error}</p>}
            <button disabled={checking || code.length < 6} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50">{checking ? "Checking…" : "Confirm email"}</button>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
              <span className="text-muted">Didn&apos;t get it?</span>
              <button type="submit" formAction={resend} formNoValidate disabled={resending || wait > 0} className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline disabled:text-muted disabled:no-underline">
                {resending ? "Sending…" : wait > 0 ? `Send a new code in 0:${String(wait).padStart(2, "0")}` : "Send a new code"}
              </button>
              <button type="button" onClick={() => { setStep("form"); setCode(""); }} className="inline-flex min-h-11 items-center font-semibold text-ink hover:underline">Use a different email</button>
            </div>
          </form>
        )}

        {step === "done" && (
          <div className="flex flex-col gap-4">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={22} strokeWidth={2.6} /></span>
            <div>
              <h2 role="status" className="font-display text-[24px] font-bold leading-tight">Your email is changed</h2>
              <p className="mt-1 text-sm text-muted">From now on, log in with <b className="font-semibold text-ink">{checked.changed}</b>.</p>
            </div>
            <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">Done</button>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Password: computer row, or a phone list item that offers to email a link. */
export function PasswordField({ lastChanged, hasPassword, phone, demo }: { lastChanged: string | null; hasPassword: boolean; phone?: boolean; demo?: boolean }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<SettingsState>(none);
  const [open, setOpen] = useState(false);
  const send = () => start(async () => setState(demo ? { message: "Sample data: no email was sent." } : await sendPasswordLink()));
  const [saved, formAction, saving] = useActionState(async (prev: SettingsState, fd: FormData) => {
    const r = demo ? { message: "Sample data: nothing was changed." } : await changePassword(prev, fd);
    if (r.message) setOpen(false);
    return r;
  }, none);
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Password</span>
        <span className="min-w-0 flex-1 text-[13px] text-muted sm:truncate">{hasPassword ? (lastChanged ? `Last changed ${lastChanged}` : "Set") : "You sign in with Google"}</span>
        {!open && <button type="button" onClick={() => { setOpen(true); setState(none); }} className={btn}>{label}</button>}
      </div>
      {open && (
        // change it right here while logged in; a link by email is the fallback
        <form action={formAction} className="mt-2 grid gap-2 sm:pl-[132px]">
          {hasPassword && <PasswordInput what="current password" name="current" autoComplete="current-password" required placeholder="Your current password"
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm focus:border-ink" />}
          <PasswordInput what="new password" name="password" autoComplete="new-password" required minLength={8} placeholder="New password (8 or more characters)"
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm focus:border-ink" />
          <PasswordInput what="new password again" name="again" autoComplete="new-password" required minLength={8} placeholder="Type it again"
            className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm focus:border-ink" />
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={saving} className="h-11 rounded-xl bg-ink px-4 text-[13px] font-semibold text-white disabled:opacity-60">{saving ? "Saving…" : "Save password"}</button>
            <button type="button" onClick={() => setOpen(false)} className="h-11 rounded-xl px-3 text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
            <button type="button" disabled={pending} onClick={send} className="ml-auto h-11 rounded-xl px-3 text-[13px] font-semibold text-accent hover:underline">{pending ? "Sending…" : "Email me a link instead"}</button>
          </div>
          {saved.error && <p role="alert" className="text-xs font-medium text-danger">{saved.error}</p>}
        </form>
      )}
      {saved.message && !open && <Note s={saved} className="pt-1 sm:pl-[132px]" />}
      <Note s={state} className="pt-1 sm:pl-[132px]" />
    </div>
  );
}

/** Sign in with Google: connect it, or say it is on. */
export function GoogleField({ connected, phone, demo }: { connected: boolean; phone?: boolean; demo?: boolean }) {
  const sub = connected ? "On. Sign in with Google or email" : "Sign in faster next time";
  const action = connected ? null : (
    <form action={demo ? undefined : connectGoogle}>
      <button type={demo ? "button" : "submit"} className={phone ? "rounded-[10px] bg-ink px-3.5 py-3 text-xs font-semibold text-white hover:bg-ink/90" : btn}>{phone ? "Connect" : "Connect Google"}</button>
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
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
      <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Google</span>
      <span className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-muted sm:truncate"><GoogleIcon size={16} /> {sub}</span>
      {action}
    </div>
  );
}

export interface Usage { label: string; used: number; of: number | null }

/**
 * The Plan card: the plan, what is used, and "Compare plans", which shows the
 * plans under it. Opens by itself when you arrive from "See plans".
 */
export function PlanCard({ plan, usage }: { plan: string; usage: Usage[] }) {
  const n = (x: number) => new Intl.NumberFormat("en-US").format(x);
  return (
    <section id="plan" className="scroll-mt-[92px]">
      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold leading-[19px]">Plan</h2>
          <span className="rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold leading-[15px]">{plan}</span>
        </div>
        {usage.map((u) => {
          const full = u.of !== null && u.used >= u.of;
          return (
            <div key={u.label} className="flex flex-col gap-1.5">
              <div className="flex text-[13px]">
                <span className="flex-1 font-medium">{u.label}</span>
                <span className={cx("font-semibold", full && "text-accent")}>{u.of === null ? `${n(u.used)} · no limit` : `${n(u.used)} of ${n(u.of)}`}</span>
              </div>
              <span className="block h-1.5 rounded-[3px] bg-subtle">
                {u.of !== null && <i className={cx("block h-full rounded-[3px]", full ? "bg-[#C99A00]" : "bg-accent")} style={{ width: `${Math.min(100, (u.used / Math.max(1, u.of)) * 100)}%` }} />}
              </span>
            </div>
          );
        })}
        <p className="text-xs text-muted">Paid plans are opening soon. Pick one and we will save it. You will pay in cedis, naira or dollars, with mobile money or card.</p>
      </div>
    </section>
  );
}


/** Computer: the list on the left. Each item opens its own page of Settings (Figma D6, D6b, D6c). */
export type SettingsTab = "account" | "security" | "notifications" | "billing" | "domain";
export function SettingsNav({ tab, base, demo }: { tab: SettingsTab; base: string; demo?: boolean }) {
  const [ask, setAsk] = useState(false);
  const items: { id: SettingsTab; label: string; Icon: typeof User }[] = [
    { id: "account", label: "Account", Icon: User },
    { id: "security", label: "Security", Icon: ShieldCheck },
    { id: "notifications", label: "Notifications", Icon: Bell },
    { id: "billing", label: "Plan and billing", Icon: CreditCard },
    { id: "domain", label: "Your domain", Icon: Globe },
  ];
  const item = "flex items-center gap-2.5 whitespace-nowrap rounded-[10px] px-3 py-2.5 text-left text-sm lg:w-full";
  return (
    // computer: the list on the left (a phone gets the list in SettingsList instead)
    <nav className="hidden md:flex md:flex-row md:flex-wrap md:gap-1.5 lg:sticky lg:top-[92px] lg:w-[200px] lg:shrink-0 lg:flex-col lg:gap-1 lg:self-start">
      {items.map(({ id, label, Icon }) => (
        <Link key={id} href={`${base}/settings${id === "account" ? "" : `?tab=${id}`}`} aria-current={tab === id ? "page" : undefined} scroll={false}
          className={cx(item, tab === id ? "border border-line bg-surface font-semibold" : "border border-transparent font-medium text-muted hover:text-ink max-md:border-line/70 max-md:bg-surface/60")}>
          <Icon size={17} strokeWidth={1.9} className={tab === id ? "text-ink" : "text-muted"} /> {label}
        </Link>
      ))}
      <button type="button" onClick={() => setAsk(true)} className={cx(item, "hidden font-medium text-danger hover:bg-[#FEE4E2] md:flex")}>
        <LogOut size={17} strokeWidth={1.9} /> Log out
      </button>
      <LogOutDialog open={ask} onClose={() => setAsk(false)} demo={demo} />
    </nav>
  );
}

/** Plan and billing: the three plans, with Monthly / Yearly (Figma D6b). */
export const SHORT: Record<string, string[]> = {
  free: ["Unlimited links and tiles", "Short links and QR codes", "7 days of page insights", "See examples of invoices and forms"],
  starter: ["Up to 10 invoices a month", "Up to 4 forms, unlimited answers", "90 days of page insights", "3 fonts"],
  pro: ["Unlimited invoices and forms", "All-time page insights", "Smart page rules", "Data export (CSV)"],
};
export function PlansGrid({ currency, current }: { currency: Currency; current: string }) {
  const [yearly, setYearly] = useState(true);
  const best = bestSavingFor(currency);
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-surface p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold leading-[19px]">Plans</h2>
        <div className="ml-auto inline-flex gap-0.5 rounded-[10px] bg-subtle p-[3px]" role="group" aria-label="Billing period">
          <button type="button" onClick={() => setYearly(false)} aria-pressed={!yearly} className={cx("rounded-lg px-3 py-1.5 text-xs", !yearly ? "bg-surface font-semibold" : "font-medium text-muted")}>Monthly</button>
          <button type="button" onClick={() => setYearly(true)} aria-pressed={yearly} className={cx("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs", yearly ? "bg-surface font-semibold" : "font-medium text-muted")}>
            Yearly <span className="rounded-full bg-ok-soft px-2 py-[3px] text-xs font-semibold text-ok-ink">save {best}%</span>
          </button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {PLANS.map((p) => {
          const you = p.name === current, hot = !!p.hot;
          return (
            <div key={p.key} className={cx("flex flex-col gap-2 rounded-2xl p-4", hot ? "bg-ink text-white" : you ? "border-2 border-ink bg-surface" : "border border-line bg-surface")}>
              <p className="flex items-center gap-1.5 text-[15px] font-semibold">
                {p.name}
                {hot && <span className="rounded-full bg-accent px-2 py-[3px] text-xs font-semibold text-white">Most picked</span>}
                {you && <span className="rounded-full bg-subtle px-2 py-[3px] text-xs font-semibold text-ink">You</span>}
              </p>
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-[26px] font-bold leading-8">{priceLabel(p, currency, yearly)}</span>
                <span className={cx("text-xs", hot ? "text-[#A4A7AE]" : "text-muted")}>{p.key === "free" ? "forever" : yearly ? "a month, billed yearly" : "a month, billed monthly"}</span>
              </p>
              <ul className="flex flex-col gap-2">
                {SHORT[p.key].map((f) => <li key={f} className="flex gap-1.5 text-xs"><span className={cx("font-semibold", hot ? "text-accent" : "text-ok-ink")}>✓</span>{f}</li>)}
              </ul>
              <span className={cx("mt-auto grid h-9 place-items-center rounded-[10px] text-[13px] font-semibold", hot ? "bg-accent text-white opacity-75" : "border border-line", !hot && !you && "opacity-75", you && "text-muted")}>
                {you ? "Current plan" : "Coming soon"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** The small window the two-step windows sit in (a sheet on a phone). */
function Dialog({ label, onClose, locked, children }: { label: string; onClose: () => void; /** true: only the window's own button closes it (backup codes shown once, so a stray tap can't throw them away) */ locked?: boolean; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const box = useRef<HTMLDivElement>(null);
  const close = locked ? () => {} : onClose;
  // focus moves in, Tab stays inside, Escape and the phone's Back button close it, focus returns to the button that opened it
  useModal(mounted, box, close);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center font-sans text-ink sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={label}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={close} className="absolute inset-0 bg-ink/40" />
      <div ref={box} className="rise relative flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[26px] bg-surface p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-[0_24px_60px_rgba(20,19,15,0.25)] sm:max-w-[520px] sm:rounded-3xl sm:p-7">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-line sm:hidden" />
        {!locked && <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2.5 top-2.5 grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-app hover:text-ink"><X size={20} /></button>}
        {children}
      </div>
    </div>,
    document.body,
  );
}

const codeBox = "h-14 w-full rounded-xl border border-line bg-surface text-center font-display text-[28px] font-bold tracking-[0.5em] outline-none placeholder:text-line focus:border-ink";

/**
 * Two-step login (Figma V3 · Two-step login): an extra code from an authenticator app (Google Authenticator,
 * Microsoft Authenticator, Authy, 1Password) every time they log in. Set up by scanning a QR code, turned
 * off with the password and a code.
 */
export function TwoStepField({ on, hasPassword, backupLeft = 0, demo }: { on: boolean; hasPassword: boolean; /** unused backup codes this account still has */ backupLeft?: number; demo?: boolean }) {
  // which window is open is fixed when it opens: turning it on flips `on` behind the window, and the window must not change under the person
  const [open, setOpen] = useState<null | "on" | "off" | "codes" | "devices">(null);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Two-step login</span>
        <span className="min-w-0 flex-1 text-[13px] text-muted">
          <b className={cx("font-semibold", on ? "text-ok-ink" : "text-ink")}>{on ? "On" : "Off"}</b> · {on ? "Logging in on a new device needs a code from your app" : "Add a code from an authenticator app"}
        </span>
        <button type="button" onClick={() => setOpen(on ? "off" : "on")} className={btn}>{on ? "Turn off" : "Set up"}</button>
      </div>
      {on && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
          <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Backup codes</span>
          <span className="min-w-0 flex-1 text-[13px] text-muted">
            <b className={cx("font-semibold", backupLeft > 2 ? "text-ink" : "text-danger")}>{backupLeft === 0 ? "None left" : `${backupLeft} left`}</b> · {backupLeft === 0 ? "Make new ones, so a lost phone can't lock you out" : "Each one gets you in once if you lose your phone"}
          </span>
          <button type="button" onClick={() => setOpen("codes")} className={btn}>New codes</button>
        </div>
      )}
      {on && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
          <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Trusted devices</span>
          <span className="min-w-0 flex-1 text-[13px] text-muted">Phones and computers where you ticked &ldquo;Don&apos;t ask again&rdquo; skip the code for 30 days</span>
          <button type="button" onClick={() => setOpen("devices")} className={btn}>Forget them</button>
        </div>
      )}
      {open === "off" && <TwoStepOff hasPassword={hasPassword} demo={demo} onClose={() => setOpen(null)} />}
      {open === "on" && <TwoStepOn demo={demo} onClose={() => setOpen(null)} />}
      {open === "codes" && <NewCodes hasPassword={hasPassword} demo={demo} onClose={() => setOpen(null)} />}
      {open === "devices" && <ForgetDevices hasPassword={hasPassword} demo={demo} onClose={() => setOpen(null)} />}
    </div>
  );
}

const DEMO_QR = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="176" height="176"><rect width="176" height="176" fill="#fff"/><g fill="#14130F"><rect x="12" y="12" width="44" height="44"/><rect x="120" y="12" width="44" height="44"/><rect x="12" y="120" width="44" height="44"/><rect x="72" y="72" width="32" height="32"/></g></svg>')}`;

function TwoStepOn({ demo, onClose }: { demo?: boolean; onClose: () => void }) {
  const router = useRouter();
  const [start, setStart] = useState<TwoStepStart | null>(null);
  const [step, setStep] = useState<"scan" | "done">("scan");
  const [codes, setCodes] = useState<string[]>([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, run] = useTransition();
  useEffect(() => {
    let live = true;
    (demo ? Promise.resolve<TwoStepStart>({ ok: true, factorId: "demo", qr: DEMO_QR, secret: "JBSWY3DPEHPK3PXP" }) : startTwoStep()).then((r) => { if (live) setStart(r); });
    return () => { live = false; };
  }, [demo]);
  const confirm = () => run(async () => {
    if (!start?.ok) return;
    setError("");
    const r: SettingsState = demo ? (/^\d{6}$/.test(code) ? { message: "ok", codes: DEMO_CODES } : { error: "Type the 6 numbers from your authenticator app." }) : await finishTwoStep(start.factorId, code);
    if (r.error) { setError(r.error); return; }
    setCodes(r.codes ?? []);
    setStep("done");
    router.refresh(); // the page behind says "On" straight away, no reload needed
  });
  return (
    <Dialog label="Set up two-step login" onClose={onClose} locked={step === "done" && codes.length > 0}>
      {step === "done" ? (
        <div className="flex flex-col gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-soft text-ok-ink"><ShieldCheck size={22} /></span>
          <div>
            <h2 role="status" className="font-display text-[24px] font-bold leading-tight">Two-step login is on</h2>
            <p className="mt-1 text-sm text-muted">From now on, logging in asks for a code from your app.{codes.length ? " Save your backup codes below: they are the only way in if you lose your phone." : " Keep the app on your phone safe."}</p>
          </div>
          {codes.length > 0 && <CodesList codes={codes} />}
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">{codes.length ? "I have saved them" : "Done"}</button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Set up two-step login</h2>
            <p className="mt-1 text-sm text-muted">Install an authenticator app (Google Authenticator, Microsoft Authenticator, Authy or 1Password), then scan this code with it.</p>
          </div>
          {!start && <p className="py-10 text-center text-sm text-muted" role="status">Getting your code…</p>}
          {start && !start.ok && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{start.error}</p>}
          {start?.ok && (
            <>
              <div className="flex flex-col items-center gap-3 rounded-2xl bg-app p-4">
                { }
                <img src={start.qr} alt="QR code to scan with your authenticator app" width={176} height={176} className="rounded-xl bg-white" />
                <div className="flex w-full flex-wrap items-center justify-center gap-2 text-xs text-muted">
                  <span>Can&apos;t scan? Type this key:</span>
                  <code className="rounded-lg bg-surface px-2 py-1 font-mono text-[12px] font-semibold tracking-wider text-ink">{start.secret}</code>
                  <button type="button" onClick={async () => { try { await copyOrThrow(start.secret); setCopied(true); } catch { /* blocked */ } }}
                    className="inline-flex min-h-9 items-center gap-1 font-semibold text-accent hover:underline"><Copy size={13} /> {copied ? "Copied" : "Copy"}</button>
                </div>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-[13px] font-semibold">Then type the 6 numbers it shows</span>
                <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code"
                  aria-label="6-digit code from your authenticator app" placeholder="••••••" className={codeBox} />
              </label>
              {error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{error}</p>}
              <button type="button" disabled={pending || code.length < 6} onClick={confirm} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Checking…" : "Turn on two-step login"}</button>
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}

const DEMO_CODES = ["K7QX2-M9HPD", "R4TNW-8CVBJ", "D3FHA-XK62E", "P9MZS-4GQYU", "W6BEN-T7JRA", "H2KCV-N5XPM", "Y8DQG-3ZSWF", "A5UJT-6BHKN", "E4RXP-9MCDV", "S7GNZ-2QWTH"];

/** The ten backup codes, shown once, with a way to copy or save them. */
function CodesList({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState(false);
  const text = `Rink backup codes\nEach one works once. Keep them somewhere safe.\n\n${codes.join("\n")}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url; a.download = "rink-backup-codes.txt"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-app p-4">
      <ul className="grid grid-cols-2 gap-x-3 gap-y-2" aria-label="Your backup codes">
        {codes.map((c) => <li key={c} className="rounded-lg bg-surface px-2 py-2 text-center font-mono text-[13px] font-semibold tracking-wider text-ink">{c}</li>)}
      </ul>
      <p className="text-[12.5px] leading-[17px] text-muted">We only show these once. Save them somewhere safe, like a password manager. If you lose your phone, type one when it asks for a code.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={async () => { try { await copyOrThrow(codes.join("\n")); setCopied(true); } catch { /* blocked */ } }} className={btn}><Copy size={14} /> {copied ? "Copied" : "Copy"}</button>
        <button type="button" onClick={download} className={btn}><Download size={14} /> Save as a file</button>
      </div>
    </div>
  );
}

/** Make ten new backup codes (the old ones stop working). Asks for the password and a code from the app first. */
function NewCodes({ hasPassword, demo, onClose }: { hasPassword: boolean; demo?: boolean; onClose: () => void }) {
  const demoAct: Act = async (_, f) => (/^(\d{6}|[A-Z0-9]{5}-?[A-Z0-9]{5})$/.test(String(f.get("code") ?? "")) ? { message: "New codes made.", codes: DEMO_CODES } : { error: "Type the 6 numbers from your authenticator app." });
  const [state, action, pending] = useActionState(demo ? demoAct : newBackupCodes, none);
  const [code, setCode] = useState("");
  const [lost, setLost] = useState(false);
  const router = useRouter();
  useEffect(() => { if (state.codes) router.refresh(); }, [state, router]);
  const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink";
  return (
    <Dialog label="New backup codes" onClose={onClose} locked={!!state.codes}>
      {state.codes ? (
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Your new backup codes</h2>
            <p className="mt-1 text-sm text-muted">The old codes don&apos;t work any more.</p>
          </div>
          <CodesList codes={state.codes} />
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">I have saved them</button>
        </div>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Make new backup codes</h2>
            <p className="mt-1 text-sm text-muted">You get 10 new codes. Any codes you have now stop working. Lost your phone? You can use one of your unused backup codes instead of the app.</p>
          </div>
          {hasPassword && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Your password</span>
              <PasswordInput name="password" required autoComplete="current-password" className={input} />
            </label>
          )}
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">{lost ? "One of your backup codes" : "A code from your authenticator app"}</span>
            {lost ? (
              <input name="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 11))} type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} required
                aria-label="One of your backup codes" placeholder="K7QX2-M9HPD" className={codeBox} />
            ) : (
              <input name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" required
                aria-label="6-digit code from your authenticator app" placeholder="••••••" className={codeBox} />
            )}
          </label>
          <button type="button" onClick={() => { setLost((v) => !v); setCode(""); }} className="-mt-2 min-h-11 self-start text-[13px] font-semibold text-accent">
            {lost ? "Use my authenticator app instead" : "I lost my phone: use a backup code"}
          </button>
          {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Cancel</button>
            <button disabled={pending || code.replace(/-/g, "").length < (lost ? 10 : 6)} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Making…" : "Make new codes"}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/** "Forget trusted devices": every browser that skipped the code with "Don't ask again" asks for it next time. */
function ForgetDevices({ hasPassword, demo, onClose }: { hasPassword: boolean; demo?: boolean; onClose: () => void }) {
  const [state, action, pending] = useActionState(demo ? noop : forgetDevices, none);
  const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink";
  return (
    <Dialog label="Forget trusted devices" onClose={onClose}>
      {state.message ? (
        <div className="flex flex-col gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={22} strokeWidth={2.6} /></span>
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Devices forgotten</h2>
            <p role="status" className="mt-1 text-sm text-muted">{state.message}</p>
          </div>
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">Done</button>
        </div>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Forget trusted devices?</h2>
            <p className="mt-1 text-sm text-muted">Every phone or computer where you ticked &ldquo;Don&apos;t ask again&rdquo; will ask for a code from your app next time. This device stays as it is. Changing your password does this too.</p>
          </div>
          {hasPassword && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Your password</span>
              <PasswordInput name="password" required autoComplete="current-password" className={input} />
            </label>
          )}
          {!hasPassword && !demo && <GoogleAgain />}
          {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Cancel</button>
            <button disabled={pending} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Forgetting…" : "Forget them"}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

function TwoStepOff({ hasPassword, demo, onClose }: { hasPassword: boolean; demo?: boolean; onClose: () => void }) {
  const [state, action, pending] = useActionState(demo ? noop : stopTwoStep, none);
  const [code, setCode] = useState("");
  const [lost, setLost] = useState(false);
  const router = useRouter();
  useEffect(() => { if (state.message) { router.refresh(); onClose(); } }, [state, onClose, router]);
  const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink";
  return (
    <Dialog label="Turn off two-step login" onClose={onClose}>
      <form action={action} className="flex flex-col gap-4">
        <div>
          <h2 className="font-display text-[24px] font-bold leading-tight">Turn off two-step login?</h2>
          <p className="mt-1 text-sm text-muted">Your account will be protected by your password alone. We will email you to say it was turned off.</p>
        </div>
        {hasPassword && (
          <label className="block">
            <span className="mb-1.5 block text-[13px] font-semibold">Your password</span>
            <PasswordInput name="password" required autoComplete="current-password" className={input} />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">{lost ? "One of your backup codes" : "A code from your authenticator app"}</span>
          {lost ? (
            <input name="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 11))} type="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} required
              aria-label="One of your backup codes" placeholder="K7QX2-M9HPD" className={codeBox} />
          ) : (
            <input name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" required
              aria-label="6-digit code from your authenticator app" placeholder="••••••" className={codeBox} />
          )}
        </label>
        <button type="button" onClick={() => { setLost((v) => !v); setCode(""); }} className="-mt-2 min-h-11 self-start text-[13px] font-semibold text-accent">
          {lost ? "Use my authenticator app instead" : "I lost my phone: use a backup code"}
        </button>
        {state.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Keep it on</button>
          <button disabled={pending || code.replace(/-/g, "").length < (lost ? 10 : 6)} className="min-h-12 rounded-xl bg-danger px-6 text-sm font-semibold text-white disabled:opacity-50">{pending ? "Turning off…" : "Turn off"}</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Phone: Log out, as a red list row (asks first). */
export function LogOutItem({ demo }: { demo?: boolean }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAsk(true)} className="block min-h-12 w-full px-4 py-3.5 text-left text-sm font-semibold text-danger">Log out</button>
      <LogOutDialog open={ask} onClose={() => setAsk(false)} demo={demo} />
    </>
  );
}

/** Delete account, with the name typed again to be sure. Card on a computer, list row on a phone. */
export function DeleteAccount({ username, hasPassword = true, phone, demo }: { username: string; hasPassword?: boolean; phone?: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(demo ? noop : deleteAccount, none);
  const [typed, setTyped] = useState("");
  const form = open && (
    <form action={action} className={cx("flex flex-wrap items-end gap-3", phone ? "px-4 pb-3.5" : "mt-1")}>
      <DeleteAccountWarning demo={demo} className="w-full" />
      <label className="min-w-[200px] flex-1">
        <span className="mb-1.5 block text-xs font-semibold">Type <b>{username}</b> to confirm</span>
        <input name="confirm" value={typed} onChange={(e) => setTyped(e.target.value)} required autoComplete="off" autoCapitalize="none" spellCheck={false} className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm focus:border-ink" />
      </label>
      {hasPassword && (
        <label className="min-w-[200px] flex-1">
          <span className="mb-1.5 block text-xs font-semibold">Your password</span>
          <PasswordInput name="password" required autoComplete="current-password" className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm focus:border-ink" />
        </label>
      )}
      <button disabled={pending || typed.trim().toLowerCase() !== username.toLowerCase()} className="h-11 rounded-[10px] bg-danger px-4 text-[13px] font-semibold text-white disabled:opacity-60">{pending ? "Deleting…" : "Delete for good"}</button>
      <button type="button" onClick={() => setOpen(false)} className="h-11 px-1 text-[13px] font-semibold text-muted hover:text-ink">Cancel</button>
      {!hasPassword && !demo && <div className="w-full"><GoogleAgain /></div>}
      <Note s={state} className="w-full" />
      <a href={demo ? undefined : "/dashboard/settings/export"} download className="inline-flex min-h-11 w-full items-center gap-1.5 text-[13px] font-semibold text-accent hover:underline"><Download size={14} /> Download my data first</a>
    </form>
  );
  if (phone) {
    return (
      <div>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="block w-full px-4 py-3.5 text-left text-sm font-semibold text-danger">Delete account</button>
        {open && <p className="px-4 pb-2 text-xs text-muted">Removes your page and its cards, your short links and all their click history, your forms with every answer and uploaded file, your invoices, clients and receipts, your saved payment methods, and any paid days left on your plan. Your page is hidden straight away; everything is removed for good after 14 days. Log in before then and press Keep my account to change your mind.</p>}
        {form}
      </div>
    );
  }
  return (
    <section id="delete" className="flex flex-col items-start gap-2 rounded-[20px] border border-[#F3C9C2] p-5">
      <h2 className="text-[15px] font-semibold text-danger">Delete account</h2>
      <p className="text-[13px] text-muted">Removes your page and its cards, your short links and all their click history, your forms with every answer and uploaded file, your invoices, clients and receipts, your saved payment methods, and any paid days left on your plan. Your page is hidden straight away; everything is removed for good after 14 days. Log in before then and press Keep my account to change your mind.</p>
      {!open && <button type="button" onClick={() => setOpen(true)} className={btn}>Delete my account</button>}
      {form}
    </section>
  );
}

/** Phone: the whole of Settings as a list (Figma "Phone · Settings"). Each row opens its own screen. */
export function SettingsList({ name, address, avatar, accent, plan, email, twoStep, support, base, demo }: {
  name: string; address: string; avatar: string | null; accent: string; plan: string; email: string; twoStep: boolean;
  support?: string | null; base: string; demo?: boolean;
}) {
  const [feedback, setFeedback] = useState(false);
  const go = (tab: SettingsTab) => `${base}/settings?tab=${tab}`;
  const row = "flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left hover:bg-app";
  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2 className="px-1 pb-1.5 text-xs font-bold uppercase tracking-wide text-muted">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">{children}</div>
    </section>
  );
  const Row = ({ tab, label, value, pill }: { tab: SettingsTab; label: string; value?: string; pill?: React.ReactNode }) => (
    <Link href={go(tab)} className={row}>
      <span className="text-sm font-semibold">{label}</span>
      <span className="ml-auto flex min-w-0 items-center gap-2">
        {value && <span className="min-w-0 truncate text-[13px] text-muted">{value}</span>}
        {pill}
        <span aria-hidden className="text-lg leading-none text-muted">›</span>
      </span>
    </Link>
  );
  return (
    <div className="flex flex-col gap-5 md:hidden">
      <Link href={go("account")} className="flex items-center gap-3.5 rounded-2xl border border-line bg-surface p-4">
        {avatar
           
          ? <img src={avatar} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover" />
          : <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full font-display text-xl font-bold" style={{ background: accent, color: readableOn(accent) }}>{(name || "?").slice(0, 1).toUpperCase()}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-base font-bold">{name}</span>
          <span className="block truncate text-[13px] text-muted">{address}</span>
        </span>
        <span className="rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold">{plan}</span>
      </Link>
      <Group title="Account">
        <Row tab="account" label="Name" value={name} />
        <Row tab="security" label="Email" value={email} />
        <Row tab="account" label="Your link" value={address} />
      </Group>
      <Group title="Security">
        <Row tab="security" label="Password and log in" />
        <Row tab="security" label="Two-step login" pill={<span className={cx("rounded-full px-2 py-[3px] text-xs font-semibold", twoStep ? "bg-ok-soft text-ok-ink" : "bg-subtle text-muted")}>{twoStep ? "On" : "Off"}</span>} />
      </Group>
      <Group title="Notifications">
        <Row tab="notifications" label="Emails from Rink" />
      </Group>
      <Group title="Plan and domain">
        <Row tab="billing" label="Plan and billing" value={plan} />
        <Row tab="domain" label="Your own domain" />
      </Group>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        <button type="button" onClick={() => setFeedback(true)} className={cx(row, "w-full text-left")}><span className="text-sm font-semibold">Send feedback</span><span aria-hidden className="ml-auto text-lg leading-none text-muted">›</span></button>
        {support && <a href={`mailto:${support}`} className={row}><span className="text-sm font-semibold">Help</span><span aria-hidden className="ml-auto text-lg leading-none text-muted">›</span></a>}
        <FeedbackDialog open={feedback} onClose={() => setFeedback(false)} demo={demo} />
        <div className="text-danger"><LogOutItem demo={demo} /></div>
      </div>
    </div>
  );
}


/** Country codes people in Rink's countries use most. Ghana first. */
const DIAL: [string, string, string][] = [
  ["GH", "+233", "Ghana"], ["NG", "+234", "Nigeria"], ["KE", "+254", "Kenya"], ["ZA", "+27", "South Africa"], ["UG", "+256", "Uganda"],
  ["TZ", "+255", "Tanzania"], ["CI", "+225", "Côte d'Ivoire"], ["SN", "+221", "Senegal"], ["CM", "+237", "Cameroon"], ["RW", "+250", "Rwanda"],
  ["ZM", "+260", "Zambia"], ["ZW", "+263", "Zimbabwe"], ["ET", "+251", "Ethiopia"], ["EG", "+20", "Egypt"], ["MA", "+212", "Morocco"],
  ["GB", "+44", "United Kingdom"], ["US", "+1", "United States / Canada"], ["DE", "+49", "Germany"], ["FR", "+33", "France"], ["AE", "+971", "UAE"],
];

/**
 * Phone number (Account): optional. A country code to pick and the number to type, right in the row,
 * then "Confirm number": the password (so we know it's you), then the code texted to the number.
 * Once checked it is a second way back in: forgot your password, and get the code by text instead of email.
 */
export function PhoneField({ phone, hasPassword, demo }: { phone: string; hasPassword: boolean; demo?: boolean }) {
  const [code, setCode] = useState("+233");
  const [digits, setDigits] = useState("");
  const [editing, setEditing] = useState(!phone);
  const [open, setOpen] = useState(false);
  // the number as it will be sent: country code, then the number without a leading 0
  const full = digits ? `${code}${digits.replace(/\D/g, "").replace(/^0+/, "")}` : "";
  const ok = /^\+[1-9]\d{7,14}$/.test(full);
  const field = "h-11 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-ink";
  if (!editing && phone) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Phone number</span>
        <span className="min-w-0 flex-1 truncate rounded-xl border border-line bg-app px-3 py-2.5 text-sm">{phone}</span>
        <button type="button" onClick={() => { setEditing(true); setDigits(""); }} className="-my-2 min-h-11 w-[52px] shrink-0 text-left text-[13px] font-semibold text-accent hover:underline sm:min-h-0">Change</button>
      </div>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-1 sm:flex-nowrap">
        <span className="w-full shrink-0 text-[13px] font-semibold sm:w-[120px]">Phone number</span>
        <div className="flex min-w-0 flex-1 gap-2">
          <select value={code} onChange={(e) => setCode(e.target.value)} aria-label="Country code" className={cx(field, "w-[108px] shrink-0 pr-1")}>
            {DIAL.map(([k, c, n]) => <option key={k} value={c}>{k} {c}</option>)}
          </select>
          <input value={digits} onChange={(e) => setDigits(e.target.value.replace(/[^\d\s]/g, "").slice(0, 14))} type="tel" inputMode="tel" autoComplete="tel-national"
            aria-label="Phone number" placeholder="24 123 4567" className={cx(field, "min-w-0 flex-1")} />
        </div>
        <button type="button" disabled={!ok} onClick={() => setOpen(true)} className="-my-2 min-h-11 shrink-0 text-left text-[13px] font-semibold text-accent hover:underline disabled:text-muted disabled:no-underline sm:min-h-0">Confirm</button>
      </div>
      <p className="text-xs text-muted sm:pl-[132px]">Optional. Lets you get a code by text if you forget your password.</p>
      {open && <AddPhone number={full} hasPassword={hasPassword} demo={demo} onClose={() => setOpen(false)} onAdded={() => { setEditing(false); setOpen(false); }} />}
    </div>
  );
}

function AddPhone({ number, hasPassword, demo, onClose, onAdded }: { number: string; hasPassword: boolean; demo?: boolean; onClose: () => void; onAdded: () => void }) {
  const router = useRouter();
  const [sent, send, sending] = useActionState(async (prev: SettingsState, fd: FormData) => {
    if (demo) return { message: "Sample data", sent: number };
    return addPhone(prev, fd);
  }, none);
  const [checked, check, checking] = useActionState(async (prev: SettingsState, fd: FormData) => {
    if (demo) return /^\d{4,10}$/.test(String(fd.get("code") ?? "").replace(/\D/g, "")) ? { message: "Sample data", changed: number } : { error: "Type the numbers from the text message." };
    return verifyPhone(prev, fd);
  }, none);
  const [step, setStep] = useState<"password" | "code" | "done">("password");
  const [code, setCode] = useState("");
  useEffect(() => { if (sent.sent) { setStep("code"); setCode(""); } }, [sent]);
  useEffect(() => { if (checked.changed) { setStep("done"); router.refresh(); } }, [checked, router]);
  const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink";
  return (
    <Dialog label="Confirm your phone number" onClose={step === "done" ? onAdded : onClose}>
      {step === "password" && (
        <form action={send} className="flex flex-col gap-4">
          <input type="hidden" name="phone" value={number} />
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Confirm your number</h2>
            <p className="mt-1 text-sm text-muted">We will text a code to <b className="font-semibold text-ink">{number}</b>.{hasPassword ? " Type your password first, so we know it's you." : ""}</p>
          </div>
          {hasPassword && (
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-semibold">Your password</span>
              <PasswordInput name="password" required autoFocus autoComplete="current-password" className={input} />
            </label>
          )}
          {sent.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{sent.error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} className="min-h-12 rounded-xl px-4 text-sm font-semibold text-muted hover:bg-app hover:text-ink">Cancel</button>
            <button disabled={sending} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-60">{sending ? "Sending…" : "Text me a code"}</button>
          </div>
        </form>
      )}
      {step === "code" && (
        <form action={check} className="flex flex-col gap-4">
          <input type="hidden" name="phone" value={number} />
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Type your code</h2>
            <p className="mt-1 text-sm text-muted">We texted a code to <b className="font-semibold text-ink">{maskPhone(number)}</b>. It can take a minute.</p>
          </div>
          <input name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoFocus required
            aria-label="Code from the text message" placeholder="••••••" className={codeBox} />
          {checked.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{checked.error}</p>}
          <button disabled={checking || code.length < 4} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white disabled:opacity-50">{checking ? "Checking…" : "Confirm number"}</button>
          <button type="button" onClick={onClose} className="min-h-11 text-[13px] font-semibold text-ink hover:underline">Use a different number</button>
        </form>
      )}
      {step === "done" && (
        <div className="flex flex-col gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-full bg-ok-soft text-ok-ink"><Check size={22} strokeWidth={2.6} /></span>
          <div>
            <h2 className="font-display text-[24px] font-bold leading-tight">Your number is added</h2>
            <p className="mt-1 text-sm text-muted">If you forget your password, choose &ldquo;Use my phone number&rdquo; and we will text you a code.</p>
          </div>
          <button type="button" onClick={onAdded} className="min-h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white">Done</button>
        </div>
      )}
    </Dialog>
  );
}
