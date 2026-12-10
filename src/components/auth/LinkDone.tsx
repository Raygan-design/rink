"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";

type View =
  | { k: "working" }
  | { k: "half" }
  | { k: "moved" }
  | { k: "expired" }
  | { k: "browser" };

/**
 * Reads what the email link brought (after the `#`), saves the login and goes
 * on. Kinds of link: sign-up (→ setup), reset password (→ new password),
 * change email (→ Settings, "Email changed").
 */
export function LinkDone({ next, queryError, queryMessage }: { next: string; queryError?: string; queryMessage?: string }) {
  const [view, setView] = useState<View>({ k: "working" });
  const isEmail = next.includes("changed=email");
  const isReset = next.startsWith("/reset-password");

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    // take the login out of the address bar straight away
    if (window.location.hash) history.replaceState(null, "", window.location.pathname + window.location.search);
    const message = hash.get("message") ?? queryMessage ?? "";
    const error = hash.get("error_description") ?? hash.get("error") ?? queryError ?? "";
    const access = hash.get("access_token");
    const refresh = hash.get("refresh_token");
    const type = hash.get("type");

    // "Secure email change": this was one of the two links, the other is still to open
    if (/other email|both/i.test(message)) { setView({ k: "half" }); return; }
    if (access && refresh) {
      fetch("/auth/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ access_token: access, refresh_token: refresh }) })
        .then((r) => {
          if (r.status === 409) { setView({ k: "browser" }); return; }
          if (!r.ok) throw new Error();
          const to = type === "recovery" ? "/reset-password" : type === "email_change" ? "/dashboard/settings?changed=email" : next;
          window.location.replace(to);
        })
        .catch(() => setView({ k: "expired" }));
      return;
    }
    // an older link opened in another app: the change may already be done
    if (error === "other_browser" && isEmail) { setView({ k: "moved" }); return; }
    setView({ k: "expired" });
  }, [next, queryError, queryMessage, isEmail]);

  if (view.k === "working") {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center" role="status">
        <Loader2 size={28} className="animate-spin text-accent" />
        <p className="text-sm text-muted">One moment…</p>
      </div>
    );
  }

  const box = (icon: React.ReactNode, title: string, body: string, actions: React.ReactNode) => (
    <div className="flex flex-col gap-4">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent">{icon}</span>
      <h1 className="font-display text-[28px] font-bold leading-tight">{title}</h1>
      <p className="text-[15px] text-muted">{body}</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">{actions}</div>
    </div>
  );
  const primary = "inline-flex min-h-12 flex-1 items-center justify-center rounded-xl bg-accent px-5 text-sm font-semibold text-white";
  const secondary = "inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-line bg-surface px-5 text-sm font-semibold";

  if (view.k === "half") {
    return box(<MailCheck size={22} />, "One more step",
      "This email is confirmed. We also sent a link to your other email address. Open that one too, and your email changes.",
      <Link href="/dashboard/settings" className={primary}>Go to Settings</Link>);
  }
  if (view.k === "browser") {
    return box(<AlertCircle size={22} />, "Open this link where you asked for it",
      "For your safety, this kind of link only works in the browser you used to ask for it. Open the email there, or ask for a new link here.",
      isReset
        ? <><Link href="/forgot-password" className={primary}>Send a new link</Link><Link href="/login" className={secondary}>Log in</Link></>
        : <><Link href="/login" className={primary}>Log in</Link><Link href="/signup" className={secondary}>Create account</Link></>);
  }
  if (view.k === "moved") {
    return box(<MailCheck size={22} />, "Your email is probably changed",
      "This link was opened in a different app or browser from the one you started in. Log in with your new email to check.",
      <Link href="/login" className={primary}>Log in</Link>);
  }
  return box(<AlertCircle size={22} />, "This link didn't work",
    "It has expired or was already used. Links work once, for a short time.",
    isReset
      ? <><Link href="/forgot-password" className={primary}>Send a new link</Link><Link href="/login" className={secondary}>Log in</Link></>
      : isEmail
        ? <><Link href="/dashboard/settings#account" className={primary}>Try again from Settings</Link><Link href="/login" className={secondary}>Log in</Link></>
        : <><Link href="/login" className={primary}>Log in</Link><Link href="/signup" className={secondary}>Create account</Link></>);
}
