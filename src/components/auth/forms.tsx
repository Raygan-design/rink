"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useState } from "react";
import { login, requestReset, resendConfirmation, signInWithGoogle, signup, updatePassword, type FormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui";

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

export function GoogleButton() {
  return (
    <form action={signInWithGoogle}>
      <button className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold hover:bg-subtle">
        <span className="font-display text-base font-bold text-[#4285F4]">G</span> Continue with Google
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
      <Button kind="ghost" className="w-full" disabled={pending}>{pending ? "Sending…" : `Send a new confirmation link to ${email}`}</Button>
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

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, {});
  return (
    <form action={action} className="space-y-4">
      <Notice state={state} />
      <EmailField />
      <PasswordField autoComplete="new-password" />
      <Button kind="accent" className="w-full" disabled={pending}>{pending ? "Creating…" : "Create my page"}</Button>
      {state.message && (
        <p className="text-center text-sm">After you confirm, <Link href="/login" className="font-semibold text-accent">log in here</Link>.</p>
      )}
      <p className="text-center text-xs text-muted">By continuing you agree to our Terms and Privacy Policy.</p>
    </form>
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
