"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Check, Link2, Loader2 } from "lucide-react";
import { shortenPublic, type ShortenResult } from "@/app/shorten/actions";
import { spring } from "@/components/landing/motion";
import { cx } from "@/lib/utils";

/**
 * Shorten a link with no account (Figma "L3 · Link shortener" and its phone
 * version): paste, Shorten (loading state), then the result slides down with
 * the short link and Copy. One line under it invites people to make an account.
 */
const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
type Grecaptcha = { ready: (cb: () => void) => void; execute: (key: string, o: { action: string }) => Promise<string> };

/** Loads Google's invisible check once (only when a site key is set) and hands back a token for one action. */
function useCaptcha() {
  useEffect(() => {
    if (!SITE_KEY || document.getElementById("recaptcha-script")) return;
    const s = document.createElement("script");
    s.id = "recaptcha-script"; s.async = true; s.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(SITE_KEY)}`;
    document.head.appendChild(s);
  }, []);
  return async (action: string): Promise<string | undefined> => {
    if (!SITE_KEY) return undefined;
    const g = (window as unknown as { grecaptcha?: Grecaptcha }).grecaptcha;
    if (!g) return undefined;
    try { return await new Promise<string>((res, rej) => g.ready(() => g.execute(SITE_KEY, { action }).then(res, rej))); } catch { return undefined; }
  };
}

export function Shortener({ sample }: { sample?: ShortenResult }) {
  const getToken = useCaptcha();
  const [url, setUrl] = useState(sample ? "https://www.youtube.com/watch?v=9bZkp7q19f0&list=PLx0sYbCqOb8" : "");
  const [res, setRes] = useState<ShortenResult | null>(sample ?? null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const copy = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!res || !res.ok) return;
    spring(e.currentTarget);
    let ok = false;
    try { await navigator.clipboard.writeText(res.url); ok = true; } catch {
      // some browsers block the clipboard API; fall back to a hidden text box
      const t = document.createElement("textarea"); t.value = res.url; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); ok = document.execCommand("copy"); t.remove();
    }
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };

  return (
    <div className="flex w-full flex-col items-center gap-[18px] lg:w-[780px] lg:gap-7">
      <form
        onSubmit={(e) => { e.preventDefault(); setCopied(false); start(async () => setRes(await shortenPublic(url, await getToken("shorten")))); }}
        className={cx("flex w-full flex-col gap-2 rounded-2xl border-2 border-ink bg-surface p-2 shadow-[0_14px_36px_rgba(20,19,15,0.06)] lg:h-[72px] lg:flex-row lg:items-center lg:gap-2.5 lg:rounded-[18px] lg:py-2.5 lg:pl-[22px] lg:pr-2.5", pending && "opacity-80")}
      >
        <label className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2.5 lg:px-0">
          <Link2 size={18} className="hidden shrink-0 text-muted lg:block" />
          <input
            value={url}
            onChange={(e) => { setUrl(e.target.value); setRes(null); }}
            disabled={pending}
            placeholder="Paste a long link…"
            aria-label="Link to shorten"
            inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-[#666C77]"
          />
        </label>
        <button type="submit" disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-[26px] py-[13px] text-[15px] font-semibold text-white transition hover:brightness-95 active:scale-[0.97] disabled:opacity-80 lg:py-[15px]">
          {pending && <Loader2 size={17} className="animate-spin" />}{pending ? "Shortening…" : "Shorten"}
        </button>
      </form>

      {SITE_KEY && (
        <p className="-mt-2 text-center text-xs leading-[16px] text-muted lg:-mt-4">
          Protected by reCAPTCHA · <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a> · <a className="underline" href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer">Terms</a>
        </p>
      )}

      {res && !res.ok && (
        <p role="alert" className="rk-down w-full rounded-xl bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-danger">{res.error}{/blocked|harm/i.test(res.error) && <> <Link href="/report" className="underline">Report a link</Link></>}</p>
      )}

      {res && res.ok && (
        <>
          <div className="rk-down flex w-full flex-col items-start gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-[0_14px_36px_rgba(20,19,15,0.08)] lg:flex-row lg:items-center lg:gap-4 lg:rounded-[20px] lg:py-[18px] lg:pl-6 lg:pr-[18px]">
            <span className="min-w-0 max-w-full truncate text-left font-display text-2xl font-bold tracking-[-0.01em] text-accent lg:flex-1 lg:text-[30px]">{res.url.replace(/^https?:\/\//, "")}</span>
            <button type="button" onClick={copy}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white lg:w-auto">
              {copied ? <>Copied <Check size={15} strokeWidth={3} /></> : "Copy"}
            </button>
          </div>
          <div className="rk-down flex w-full flex-col items-center gap-2.5 text-center lg:flex-row lg:gap-4 lg:text-left" style={{ animationDelay: "120ms" }}>
            <p className="text-sm leading-[21px] text-muted lg:w-[590px]">Want to see who clicks it? Create a free account to see clicks, places and more.</p>
            <Link href="/signup" className="flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-[13px] font-semibold hover:bg-app lg:ml-auto">Create an account</Link>
          </div>
        </>
      )}
    </div>
  );
}
