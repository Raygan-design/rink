"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Eye, EyeOff, Lock, Mail, MailCheck } from "lucide-react";
import { useState } from "react";
import { login, requestReset, resendConfirmation, signInWithGoogle, signup, updatePassword, type FormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui";
import { GoogleIcon } from "@/components/GoogleIcon";
import { maskEmail } from "@/lib/mask";

const input = "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm placeholder:text-muted/70 focus:border-ink";

function Notice({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="rounded-xl bg-[#FEF3F2] px-3.5 py-2.5 text-sm font-medium text-danger">{state.error}</p>;
  if (state.message) return <p className="rounded-xl bg-ok-soft px-3.5 py-2.5 text-sm font-medium text-ok">{state.message}</p>;
  return null;
}

function EmailField() {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold">Email</span>
      <span className="relative block">
        <Mail size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={`${input} pl-10`} />
      </span>
    </label>
  );
}

function PasswordField({ label = "Password", name = "password", autoComplete = "current-password", extra }: { label?: string; name?: string; autoComplete?: string; extra?: React.ReactNode }) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center text-[13px] font-semibold">{label}<span className="ml-auto">{extra}</span></span>
      <span className="relative block">
        <Lock size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          name={name} type={show ? "text" : "password"} required minLength={8} autoComplete={autoComplete}
          placeholder="At least 8 characters" className={`${input} px-10`}
        />
        <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );
}

export function GoogleButton({ claim }: { claim?: string }) {
  return (
    <form action={signInWithGoogle}>
      {claim && <input type="hidden" name="claim" value={claim} />}
      <button className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold hover:bg-subtle">
        <GoogleIcon /> Continue with Google
      </button>
    </form>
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
      <Button kind="ghost" className="w-full" disabled={pending}>{pending ? "Sending…" : `Send a new confirmation link to ${maskEmail(email)}`}</Button>
    </form>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, {});
  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <Notice state={state} />
        <EmailField />
        <PasswordField extra={<Link href="/forgot-password" className="text-xs font-semibold text-accent">Forgot password?</Link>} />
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

function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [state, action, pending] = useActionState(resendConfirmation, {});
  const inbox = inboxFor(email);
  return (
    <div className="space-y-5">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-soft text-accent"><MailCheck size={26} /></span>
      <div>
        <h1 className="font-display text-[30px] font-bold leading-[1.15] sm:text-4xl">Check your email</h1>
        <p className="mt-2 text-[15px] text-muted">We sent a link to <b className="font-semibold text-ink">{maskEmail(email)}</b>. Tap it to finish making your page. It can take a minute.</p>
      </div>
      {inbox && (
        <a href={inbox.href} target="_blank" rel="noopener noreferrer"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-white hover:brightness-110">
          <Mail size={18} /> {inbox.label}
        </a>
      )}
      <Notice state={state} />
      <form action={action} className="flex flex-wrap items-center gap-1.5 text-sm">
        <input type="hidden" name="email" value={email} />
        <span className="text-muted">Did not get it?</span>
        <button disabled={pending} className="font-semibold text-accent disabled:opacity-60">{pending ? "Sending…" : "Send it again"}</button>
      </form>
      <div className="h-px bg-line" />
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-sm font-semibold"><ArrowLeft size={15} /> Wrong email? Go back</button>
      <p className="text-xs text-muted">Tip: check your spam or promotions folder too.</p>
    </div>
  );
}

/** Everything on the sign up screen, so it can swap to “Check your email” once the form is sent. */
export function SignupPanel({ claim, host, children }: { claim?: string; host: string; children?: React.ReactNode }) {
  const [round, setRound] = useState(0);
  return <SignupInner key={round} claim={claim} host={host} onReset={() => setRound((r) => r + 1)}>{children}</SignupInner>;
}

function SignupInner({ claim, host, onReset, children }: { claim?: string; host: string; onReset: () => void; children?: React.ReactNode }) {
  const [state, action, pending] = useActionState(signup, {});
  if (state.sent) return <CheckEmail email={state.sent} onBack={onReset} />;
  return (
    <>
      <h1 className="font-display text-[30px] font-bold leading-[1.15] sm:text-4xl">{claim ? "Your link is waiting" : "Make a page that feels like you"}</h1>
      <p className="mb-6 mt-2 text-[15px] text-muted">{claim ? "Create your account, then lock it in on the next step. It takes a minute." : "Free forever. Links, short links and click tracking."}</p>
      <div className="space-y-4">
        {claim && (
          <p className="flex items-center gap-2 rounded-xl bg-accent-soft px-4 py-3 text-sm">
            <b className="min-w-0 flex-1 truncate font-semibold">{host}/{claim}</b>
            <span className="shrink-0 text-xs font-semibold text-ok">free right now</span>
          </p>
        )}
        {children}
        <GoogleButton claim={claim} />
        <Divider>or with email</Divider>
        <form action={action} className="space-y-4">
          {claim && <input type="hidden" name="claim" value={claim} />}
          <Notice state={state} />
          {state.error?.startsWith("There is already an account") && (
            <Link href={`/login${claim ? `?claim=${claim}` : ""}`} className="block text-center text-sm font-semibold text-accent">Log in instead</Link>
          )}
          <EmailField />
          <PasswordField autoComplete="new-password" />
          <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Creating…" : "Create my page"}</Button>
          <p className="text-center text-xs text-muted">By continuing you agree to our Terms and Privacy Policy.</p>
        </form>
      </div>
    </>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <EmailField />
      <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
      <p className="text-center text-xs text-muted">Can&apos;t find it? Check your spam folder.</p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(updatePassword, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <PasswordField label="New password" autoComplete="new-password" />
      <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" />
      <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Saving…" : "Update password"}</Button>
    </form>
  );
}
