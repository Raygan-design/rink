"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Tells the server which time zone you are in (one small cookie), so a day in your analytics starts at your
 * midnight and "best time" is in your hours, not London's. The first time it is set the screen refreshes once.
 */
export function TimeZoneCookie() {
  const router = useRouter();
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz || !/^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+){0,2}$/.test(tz)) return;
      const have = document.cookie.split("; ").find((c) => c.startsWith("rink_tz="))?.slice(8);
      if (have === encodeURIComponent(tz) || have === tz) return;
      document.cookie = `rink_tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    } catch { /* a browser that will not say: UTC it is */ }
  }, [router]);
  return null;
}
