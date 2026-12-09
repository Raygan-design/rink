"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { pageView, startPostHog } from "@/lib/posthog";

/** Starts PostHog for a signed-in owner and counts each dashboard screen once. Does nothing without a key. */
export function PostHogDash({ userId }: { userId: string }) {
  const path = usePathname();
  useEffect(() => { startPostHog(userId); }, [userId]);
  useEffect(() => { pageView(path); }, [path]);
  return null;
}
