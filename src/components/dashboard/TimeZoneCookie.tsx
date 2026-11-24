"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Tells the server which time zone you are in (one small cookie), so a day in your analytics starts at your
 * midnight and "best time" is in your hours. The server already guesses from the request, so the screen only
 * refreshes when the browser says something different.
 */
export function TimeZoneCookie({ used }: { /** the time zone the server used for this screen */ used?: string }) {
  const router = useRouter();
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz || !/^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz)) return;
      const have = document.cookie.split("; ").find((c) => c.startsWith("rink_tz="))?.slice(8);
      if (have === encodeURIComponent(tz) || have === tz) return;
      document.cookie = `rink_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      // refresh only when the server guessed differently; most visits, its guess (from the request) is right
      if (tz !== used) router.refresh();
    } catch { /* a browser that will not say: UTC it is */ }
  }, [router, used]);
  return null;
}
