"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowLeft, Eye, EyeOff, Link2, Mail, MailCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { login, requestPhoneReset, requestReset, resendConfirmation, signInWithGoogle, signup, updatePassword, verifyBackupLogin, verifyLoginCode, verifyPhoneReset, verifySignupCode, type FormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui";
import { GoogleIcon } from "@/components/GoogleIcon";
import { maskEmail, maskPhone } from "@/lib/mask";
import { weakPassword } from "@/lib/password-strength";
import { suggestEmail } from "@/lib/email-typo";
import { copyOrThrow } from "@/lib/copy";

// 48px tall, and 16px text on a phone so iPhones don't zoom in when you tap a box
const input = "h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base placeholder:text-muted/70 focus:border-ink sm:text-sm";


const OFFLINE = "You seem to be offline. Check your connection and try again.";
/** With no connection the form says so plainly instead of failing. The form still posts on its own before the page has loaded its JavaScript. */
function useOffline() {
  const [off, setOff] = useState(false);
  return { off, onSubmit: (e: React.FormEvent) => { if (typeof navigator !== "undefined" && navigator.onLine === false) { e.preventDefault(); setOff(true); } else setOff(false); } };
}

function Notice({ state, offline }: { state: FormState; offline?: boolean }) {
  if (offline) return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{OFFLINE}</p>;
  if (state.error) return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>;
  if (state.message) return <p role="status" className="rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-medium text-ok-ink">{state.message}</p>;
  return null;
}

// The boxes keep what was typed in their own state: React clears a form after its action runs,
// and someone who gets "that password isn't right" shouldn't have to type their email again.
function EmailField({ defaultValue, onValue, suggest, autoComplete = "email" }: { defaultValue?: string; onValue?: (v: string) => void; suggest?: boolean; autoComplete?: string }) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [dismissed, setDismissed] = useState("");
  const fix = suggest ? suggestEmail(value) : null;
  return (
    <div className="block">
      <label htmlFor="email-field" className="mb-1.5 block text-[13px] font-semibold">Email</label>
      <span className="relative block">
        <input id="email-field" name="email" type="email" required autoComplete={autoComplete} autoCapitalize="none" spellCheck={false} placeholder="you@email.com" value={value} onChange={(e) => { setValue(e.target.value); onValue?.(e.target.value); }} className={input} />
      </span>
      {fix && dismissed !== value && (
        <span role="status" className="mt-1.5 block text-xs text-muted">Did you mean <button type="button" onClick={() => { setValue(fix); onValue?.(fix); }} className="hit font-semibold text-ink underline">{fix}</button>? <button type="button" onClick={() => setDismissed(value)} className="hit underline">No, it is right</button></span>
      )}
    </div>
  );
}

function PasswordField({ label = "Password", name = "password", autoComplete = "current-password", extra, email }: { label?: string; name?: string; autoComplete?: string; extra?: React.ReactNode; email?: string }) {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");
  // a NEW password has rules; the box for an existing one only asks for what was typed (it must not tell anyone the rules)
  const isNew = autoComplete === "new-password";
  const weak = isNew && value.length >= 8 && name === "password" ? weakPassword(value, email) : null;
  return (
    <div className="block">
      <div className="mb-1.5 flex items-center text-[13px] font-semibold"><label htmlFor={`${name}-field`}>{label}</label><span className="ml-auto">{extra}</span></div>
      <span className="relative block">
        <input
          id={`${name}-field`} name={name} type={show ? "text" : "password"} required minLength={isNew ? 8 : undefined} maxLength={isNew ? 72 : undefined} autoComplete={autoComplete} value={value} onChange={(e) => { setValue(e.target.value); e.currentTarget.setCustomValidity(""); }}
          onInvalid={(e) => e.currentTarget.setCustomValidity(e.currentTarget.value ? "Use at least 8 characters." : "Type your password.")}
          aria-describedby={weak ? `${name}-weak` : undefined}
          placeholder={isNew ? "At least 8 characters" : "Your password"} className={`${input} pr-12`}
        />
        <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}
          className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-muted hover:text-ink">
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
      {weak && <span id={`${name}-weak`} role="status" className="mt-1.5 block text-xs font-medium text-danger">{weak}</span>}
    </div>
  );
}

/** Instagram, TikTok, Facebook, Snapchat and similar apps open links in their own browser, where Google blocks sign-in. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|Line\/|Twitter|LinkedInApp/i;

export function GoogleButton({ claim, next }: { claim?: string; next?: string }) {
  const [inApp, setInApp] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => { setInApp(IN_APP.test(navigator.userAgent)); }, []);
  if (inApp) return (
    <div className="rounded-xl border border-line bg-surface p-3.5 text-[13px]">
      <p className="font-semibold">Google sign-in needs your phone&apos;s browser</p>
      <p className="mt-1 text-muted">This app&apos;s browser blocks it. Use your email below, or copy this page&apos;s link and open it in Chrome or Safari.</p>
      <button type="button" onClick={async () => { try { await copyOrThrow(location.href); setCopied(true); } catch { /* blocked */ } }}
        className="mt-2.5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-subtle px-3 text-[13px] font-semibold">
        <Link2 size={14} /> {copied ? "Link copied" : "Copy link"}
      </button>
    </div>
  );
  return (
    <form action={signInWithGoogle}>
      {claim && <input type="hidden" name="claim" value={claim} />}
      {next && <input type="hidden" name="next" value={next} />}
      <GoogleSubmit />
    </form>
  );
}

function GoogleSubmit() {
  const { pending } = useFormStatus();
  return (
      <button disabled={pending} className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-5 text-[15px] font-semibold hover:bg-subtle sm:text-sm">
        <GoogleIcon /> {pending ? "Opening Google…" : "Continue with Google"}
      </button>
  );
}

export function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted">
      <span className="h-px flex-1 bg-line" />{children}<span className="h-px flex-1 bg-line" />
    </div>
  );
}

function ResendConfirmation({ email }: { email: string }) {
  const [state, action, pending] = useActionState(resendConfirmation, {});
  return (
    <form action={action} className="space-y-3 rounded-xl border border-line bg-surface p-3.5">
      <input type="hidden" name="email" value={email} />
      <Notice state={state} />
      <Button kind="ghost" className="w-full" disabled={pending}>{pending ? "Sending…" : `Send a new confirmation email to ${maskEmail(email)}`}</Button>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, {});
  const o = useOffline();
  return (
    <div className="space-y-4">
      <form action={action} onSubmit={o.onSubmit} className="space-y-4">
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <Notice state={state} offline={o.off} />
        <EmailField autoComplete="username" />
        <PasswordField extra={<Link href="/forgot-password" className="-my-3 hidden py-3 pl-3 text-xs font-semibold text-accent sm:inline-block">Forgot password?</Link>} />
        {/* on a phone it gets its own row under the box (Figma E · Phone · Log in) */}
        <div className="-my-2 flex justify-end sm:hidden">
          <Link href="/forgot-password" className="inline-flex min-h-11 items-center pl-4 text-[13px] font-semibold text-accent">Forgot password?</Link>
        </div>
        <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Logging in…" : "Log in"}</Button>
      </form>
      {state.resend && <ResendConfirmation email={state.resend} />}
    </div>
  );
}

/** Opens the inbox they most likely use, when we can tell from the address. */
function inboxFor(email: string): { label: string; href: string } | null {
  const d = email.split("@")[1]?.toLowerCase() ?? "";
  if (/^(gmail|googlemail)\.com$/.test(d)) return { label: "Open Gmail", href: "https://mail.google.com/mail/u/0/#inbox" };
  if (/^(outlook|hotmail|live|msn)\./.test(d)) return { label: "Open Outlook", href: "https://outlook.live.com/mail/0/" };
  if (/^(yahoo|ymail)\./.test(d)) return { label: "Open Yahoo Mail", href: "https://mail.yahoo.com" };
  if (/^(icloud|me|mac)\.com$/.test(d)) return { label: "Open iCloud Mail", href: "https://www.icloud.com/mail" };
  return null;
}

/** Supabase's email codes are 6 numbers (Authentication → Email OTP Length = 6, see supabase/email-templates/README.md). */
const CODE_LENGTH = 6;

/** Picks the numbers out of whatever was pasted: one run of 6 to 10 digits if there is one ("Your code is 482913"), else all the digits. */
function pickCode(raw: string) {
  // numbers typed on an Arabic or Persian keyboard (٠-٩, ۰-۹) count as 0-9
  const text = raw.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const run = text.match(/\b\d{6,10}\b/);
  return (run ? run[0] : text.replace(/\D/g, "")).slice(0, 10);
}

/**
 * One box for each number. It is really one input laid over the boxes, so typing moves along by itself, a whole code can be
 * pasted, backspace works, and an iPhone offers the code from the email above the keyboard (one-time-code). A longer code
 * (7 to 10 numbers, if Supabase were set to send one) gets more boxes.
 */
function CodeBoxes({ value, onChange, invalid }: { value: string; onChange: (v: string) => void; invalid?: boolean }) {
  const [focus, setFocus] = useState(true);
  const count = Math.max(CODE_LENGTH, value.length);
  const here = Math.min(value.length, count - 1);
  return (
    <div className="relative">
      <div className="flex gap-2" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={`grid h-14 min-w-0 flex-1 place-items-center rounded-xl border bg-surface font-display text-[28px] font-bold leading-9 ${invalid ? "border-danger" : focus && i === here ? "border-ink" : "border-line"}`}>{value[i] ?? ""}</span>
        ))}
      </div>
      <input name="code" value={value} onChange={(e) => onChange(pickCode(e.target.value))} onPaste={(e) => { e.preventDefault(); onChange(pickCode(e.clipboardData.getData("text"))); }}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus={typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches} required
        aria-label="Code from your email" aria-invalid={invalid ? true : undefined}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none" />
    </div>
  );
}

export function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [state, action, pending] = useActionState(resendConfirmation, {});
  const [checked, check, checking] = useActionState(verifySignupCode, {});
  const [code, setCode] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const tried = useRef(""); // the code that was last sent, so one code is never sent twice in a row
  const inbox = inboxFor(email);
  // the 6th number sends it by itself
  useEffect(() => {
    if (code.length === CODE_LENGTH && tried.current !== code && !checking) { tried.current = code; form.current?.requestSubmit(); }
  }, [code, checking]);
  const wrong = !!checked.error && code === tried.current;
  return (
    <div className="space-y-4">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent"><MailCheck size={26} /></span>
      <div>
        <h1 className="font-display text-[30px] font-bold leading-9 sm:text-4xl sm:leading-[42px]">Check your email</h1>
        <p className="mt-4 text-[15px] leading-[22px] text-muted">Use the link or enter the code sent to <b className="font-semibold text-ink">{maskEmail(email)}</b>.</p>
      </div>
      <form ref={form} action={check} onSubmit={() => { tried.current = code; }} className="space-y-4">
        <input type="hidden" name="email" value={email} />
        <CodeBoxes value={code} invalid={wrong}
          // after a wrong code, the next number starts a new one instead of becoming a 7th
          onChange={(v) => setCode(wrong && v.length === code.length + 1 && v.startsWith(code) ? v.slice(-1) : v)} />
        {wrong && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{checked.error}</p>}
        <Button kind="accent" className="w-full" disabled={checking || code.length < CODE_LENGTH}>{checking ? "Checking…" : "Confirm"}</Button>
      </form>
      {inbox && (
        <a href={inbox.href} target="_blank" rel="noopener noreferrer"
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-[15px] font-semibold leading-[18px] text-ink hover:bg-subtle">
          <Mail size={18} /> {inbox.label}
        </a>
      )}
      <Notice state={state} />
      <form action={action} className="flex flex-wrap items-center gap-1.5 text-sm leading-[17px]">
        <input type="hidden" name="email" value={email} />
        <span className="text-muted">Did not get it?</span>
        <button disabled={pending} className="-my-3.5 py-3.5 font-semibold text-accent disabled:opacity-60">{pending ? "Sending…" : "Send a new code"}</button>
      </form>
      <div className="h-px bg-line" />
      <button type="button" onClick={onBack} className="-mb-1.5 -mt-3.5 flex w-fit items-center gap-1.5 py-3.5 text-sm font-semibold leading-[17px]"><ArrowLeft size={15} /> Wrong email? Go back</button>
      <p className="text-xs leading-[15px] text-muted">Tip: check your spam or promotions folder too.</p>
      <p className="text-sm text-muted">Already have an account, or already confirmed? <Link href="/login" className="hit font-semibold text-accent">Log in</Link> or <Link href="/forgot-password" className="hit font-semibold text-accent">reset your password</Link>.</p>
    </div>
  );
}

/** Everything on the sign up screen, so it can swap to “Check your email” once the form is sent. */
export function SignupPanel({ claim, host, plan, children }: { claim?: string; host: string; plan?: string; children?: React.ReactNode }) {
  const [round, setRound] = useState(0);
  return <SignupInner key={round} claim={claim} host={host} plan={plan} onReset={() => setRound((r) => r + 1)}>{children}</SignupInner>;
}

function SignupInner({ claim, host, plan, onReset, children }: { claim?: string; host: string; plan?: string; onReset: () => void; children?: React.ReactNode }) {
  const [state, action, pending] = useActionState(signup, {});
  const o = useOffline();
  const [typedEmail, setTypedEmail] = useState("");
  if (state.sent) return <CheckEmail email={state.sent} onBack={onReset} />;
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-[1.15] sm:text-4xl">{claim ? "Your link is waiting" : "Welcome to Rink"}</h1>
      <p className="mb-7 mt-2 text-[15px] text-muted">{claim ? "Create your account to lock it in." : "One tool for everything you do."}</p>
      <div className="space-y-4">
        {claim && (
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-accent-soft px-4 py-3 text-sm">
            <Link2 size={14} className="shrink-0 text-muted" />
            <b className="min-w-0 flex-1 break-all font-semibold">{host}/{claim}</b>
            <span className="text-xs font-semibold text-ok-ink">free right now</span>
          </p>
        )}
        {children}
        <GoogleButton claim={claim} />
        <Divider>or with email</Divider>
        <form action={action} onSubmit={o.onSubmit} className="space-y-4">
          {claim && <input type="hidden" name="claim" value={claim} />}
          {plan && <input type="hidden" name="plan" value={plan} />}
          <Notice state={state} offline={o.off} />
          <EmailField suggest onValue={setTypedEmail} />
          <PasswordField autoComplete="new-password" email={typedEmail} />
          <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Creating…" : "Create my page"}</Button>
          <p className="text-center text-xs text-muted">By continuing you agree to our <Link href="/terms" target="_blank" rel="noopener" className="-my-3.5 inline-block py-3.5 underline underline-offset-2">Terms</Link> and <Link href="/privacy" target="_blank" rel="noopener" className="-my-3.5 inline-block py-3.5 underline underline-offset-2">Privacy Policy</Link>.</p>
        </form>
      </div>
    </>
  );
}

export function ForgotForm() {
  // texting a code is switched off for now (it costs money per text); ForgotByPhone stays in the code for later
  return <ForgotByEmail />;
}

function ForgotByEmail() {
  const [state, action, pending] = useActionState(requestReset, {});
  const o = useOffline();
  return (
    <form action={action} onSubmit={o.onSubmit} className="space-y-4">
      <Notice state={state} offline={o.off} />
      <EmailField key={state.email ?? ""} defaultValue={state.email} suggest />
      <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
      <p className="text-center text-xs text-muted">Can&apos;t find it? Check your spam folder.</p>
    </form>
  );
}

/** For anyone who added a phone number in Settings: a code by text, then a new password. */
function ForgotByPhone() {
  const [asked, ask, asking] = useActionState(requestPhoneReset, {});
  const [checked, check, checking] = useActionState(verifyPhoneReset, {});
  const [code, setCode] = useState("");
  const phone = checked.sent ?? asked.sent;
  if (!phone) {
    return (
      <form action={ask} className="space-y-4">
        <Notice state={asked} />
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">Phone number, with country code</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="+233 24 123 4567"
            className="h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] outline-none focus:border-ink" />
        </label>
        <Button kind="accent" className="w-full" disabled={asking}>{asking ? "Sending…" : "Text me a code"}</Button>
        <p className="text-center text-xs text-muted">Only works if you added your number in Settings.</p>
      </form>
    );
  }
  return (
    <form action={check} className="space-y-4">
      <input type="hidden" name="phone" value={phone} />
      <p role="status" className="rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-medium text-ok-ink">If that number is on an account, we texted a code to {maskPhone(phone)}.</p>
      {checked.error && <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{checked.error}</p>}
      <input name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} type="text" inputMode="numeric" pattern="[0-9]*"
        autoComplete="one-time-code" autoFocus required aria-label="Code from the text message" placeholder="••••••"
        className="h-14 w-full rounded-xl border border-line bg-surface text-center font-display text-[28px] font-bold tracking-[0.5em] outline-none placeholder:text-line focus:border-ink" />
      <Button kind="accent" className="w-full" disabled={checking || code.length < 4}>{checking ? "Checking…" : "Continue"}</Button>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  const o = useOffline();
  return (
    <form action={action} onSubmit={o.onSubmit} className="space-y-4">
      <Notice state={state} offline={o.off} />
      <PasswordField label="New password" autoComplete="new-password" />
      <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" />
      <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Saving…" : "Update password"}</Button>
    </form>
  );
}

/** The code from the authenticator app, after the password (or Google) has already been accepted. */
export function TwoStepLoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState(verifyLoginCode, {});
  const [backupState, backupAction, backupPending] = useActionState(verifyBackupLogin, {});
  const [code, setCode] = useState("");
  const [backup, setBackup] = useState("");
  // lost phone: type a backup code instead of the 6 numbers
  const [useBackup, setUseBackup] = useState(false);
  return (
    <div className="space-y-4">
      {useBackup ? (
        <form action={backupAction} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <Notice state={backupState} />
          <input name="backup" value={backup} onChange={(e) => setBackup(e.target.value.toUpperCase().replace(/[^A-Z0-9-\s]/g, "").slice(0, 12))} type="text" autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            autoFocus required aria-label="One of your backup codes" placeholder="XXXXX-XXXXX"
            className="h-14 w-full rounded-xl border border-line bg-surface text-center font-mono text-[22px] font-bold tracking-[0.18em] outline-none placeholder:text-line focus:border-ink" />
          <p className="text-center text-[13px] leading-[18px] text-muted">Use one of the 10 backup codes you saved when you turned on two-step login. Each code works once.</p>
          <Button kind="accent" className="w-full" disabled={backupPending || backup.replace(/[^A-Za-z0-9]/g, "").length < 10}>{backupPending ? "Checking…" : "Continue"}</Button>
        </form>
      ) : (
        <form action={action} className="space-y-4">
          <input type="hidden" name="next" value={next} />
          <Notice state={state} />
          <input name="code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} type="text" inputMode="numeric" pattern="[0-9]*"
            autoComplete="one-time-code" autoFocus required aria-label="6-digit code from your authenticator app" placeholder="••••••"
            className="h-14 w-full rounded-xl border border-line bg-surface text-center font-display text-[28px] font-bold tracking-[0.5em] outline-none placeholder:text-line focus:border-ink" />
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm text-muted">
            <input type="checkbox" name="trust" className="h-[18px] w-[18px] shrink-0 accent-[#14130F]" />
            Don&apos;t ask again on this device for 30 days
          </label>
          <Button kind="accent" className="w-full" disabled={pending || code.length < 6}>{pending ? "Checking…" : "Continue"}</Button>
        </form>
      )}
      <button type="button" onClick={() => setUseBackup((v) => !v)} className="block min-h-11 w-full text-center text-sm font-semibold text-accent hover:underline">
        {useBackup ? "Use my authenticator app instead" : "Lost your phone? Use a backup code"}
      </button>
      <form action="/auth/signout" method="post" className="text-center">
        {/* only this browser: someone who knows just the password must not be able to log the owner out everywhere */}
        <input type="hidden" name="scope" value="local" />
        <button className="min-h-11 text-sm font-semibold text-muted hover:text-ink">Log out instead</button>
      </form>
      {!useBackup && <p className="text-center text-xs text-muted">No backup codes? Contact us and we will help you back in.</p>}
    </div>
  );
}
