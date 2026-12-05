"use client";

import { useEffect } from "react";
import { CONSENT_EVENT, parseConsent } from "@/lib/consent";

/** Remembers, in this browser only, that the visitor has been here. Used for the "first visit" rule. */
export function SeenMarker({ pageId }: { pageId: string }) {
  useEffect(() => {
    // only with the visitor's OK ("Accept all" in the cookie notice); waits for the choice if it has not been made yet
    const mark = () => {
      if (parseConsent(document.cookie) !== "all") return;
      try {
        const key = pageId.slice(0, 8);
        const have = (document.cookie.match(/(?:^|; )rink_seen=([^;]*)/)?.[1] ?? "").split(".").filter(Boolean);
        if (!have.includes(key)) document.cookie = `rink_seen=${[...have, key].slice(-20).join(".")}; path=/; max-age=31536000; samesite=lax`;
      } catch { /* cookies blocked: they just count as new each time */ }
    };
    mark();
    window.addEventListener(CONSENT_EVENT, mark);
    return () => window.removeEventListener(CONSENT_EVENT, mark);
  }, [pageId]);
  return null;
}
