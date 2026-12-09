/**
 * PostHog (product analytics), set up to stay far inside its free allowance:
 *  - runs only inside the signed-in dashboard, never on public bio pages, short links or forms;
 *  - sends a small list of named events (below) and page views, not every click ("autocapture" is off);
 *  - never sends emails, phone numbers, names or invoice amounts, only the anonymous account id;
 *  - recordings are off unless NEXT_PUBLIC_POSTHOG_REPLAY=on, and then they are sampled and mask all text.
 * With no NEXT_PUBLIC_POSTHOG_KEY, nothing loads and nothing is sent.
 */
import posthog from "posthog-js";

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? "";
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

/** The only event names Rink sends. Keep this list short: it is what keeps the bill at zero. */
export type RinkEvent =
  | "page_published"
  | "link_added"
  | "short_link_created"
  | "form_created"
  | "invoice_created"
  | "invoice_sent"
  | "payment_recorded"
  | "upgrade_clicked";

let started = false;

export function startPostHog(userId: string) {
  if (!POSTHOG_KEY || typeof window === "undefined") return;
  if (!started) {
    started = true;
    posthog.init(POSTHOG_KEY, {
      api_host: POSTHOG_HOST,
      autocapture: false,
      capture_pageview: false, // sent by hand on each dashboard screen, see PostHogDash
      capture_pageleave: false,
      capture_dead_clicks: false,
      capture_heatmaps: false,
      capture_performance: false, // no page-speed measurements: they would be most of the events
      advanced_disable_flags: true, // Rink uses no feature flags, so no flag checks on every page
      disable_surveys: true,
      persistence: "localStorage",
      person_profiles: "identified_only",
      disable_session_recording: process.env.NEXT_PUBLIC_POSTHOG_REPLAY !== "on",
      session_recording: { maskAllInputs: true, maskTextSelector: "*" },
    });
  }
  posthog.identify(userId); // the anonymous account id only, no email or name
}

export function track(event: RinkEvent, props?: Record<string, string | number | boolean>) {
  if (!POSTHOG_KEY || !started) return;
  posthog.capture(event, props);
}

export function pageView(path: string) {
  if (!POSTHOG_KEY || !started) return;
  posthog.capture("$pageview", { $current_url: path });
}
