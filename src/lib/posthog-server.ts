import "server-only";
import { after } from "next/server";
import { POSTHOG_HOST, POSTHOG_KEY, type RinkEvent } from "@/lib/posthog";

/**
 * Sends one named event to PostHog from the server, after the answer has gone to the person (so it never slows
 * anything down). Only the anonymous account id and the event name leave Rink. Does nothing without a key, and
 * never throws: analytics must not be able to break a save.
 */
export function trackServer(userId: string, event: RinkEvent) {
  if (!POSTHOG_KEY) return;
  const send = () =>
    fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ api_key: POSTHOG_KEY, event, distinct_id: userId, properties: { $process_person_profile: false } }),
      signal: AbortSignal.timeout(3000),
    }).catch(() => {});
  try { after(send); } catch { void send(); }
}
