"use client";

import { useEffect } from "react";

/** Remembers, in this browser only, that the visitor has been here. Used for the "first visit" rule. */
export function SeenMarker({ pageId }: { pageId: string }) {
  useEffect(() => {
    try {
      const key = pageId.slice(0, 8);
      const have = (document.cookie.match(/(?:^|; )loop_seen=([^;]*)/)?.[1] ?? "").split(".").filter(Boolean);
      if (!have.includes(key)) document.cookie = `loop_seen=${[...have, key].slice(-20).join(".")}; path=/; max-age=31536000; samesite=lax`;
    } catch { /* cookies blocked: they just count as new each time */ }
  }, [pageId]);
  return null;
}
