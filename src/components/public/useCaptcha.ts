"use client";

import { useEffect } from "react";

const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
type Grecaptcha = { ready: (cb: () => void) => void; execute: (key: string, o: { action: string }) => Promise<string> };

/** Loads Google's invisible check once (only when a site key is set) and hands back a token for one action. */
export function useCaptcha() {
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
