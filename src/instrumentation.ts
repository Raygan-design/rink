import * as Sentry from "@sentry/nextjs";

/**
 * Error alerts (Sentry, project "rink"). Server side only: nothing is added to the pages people download, and no
 * personal details are sent (no cookies, no request bodies, no IP). With no SENTRY_DSN set, nothing is sent at all.
 * Errors are only reported from the real site and staging, not while developing.
 */
export function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || process.env.NODE_ENV !== "production") return;
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? "production",
    tracesSampleRate: 0, // errors only, no speed tracing
    beforeSend(event) {
      // keep the error and where it happened; drop who asked and what they sent
      if (event.request) { delete event.request.cookies; delete event.request.data; delete event.request.headers; delete event.request.query_string; }
      delete event.user;
      return event;
    },
  });
}

export const onRequestError = Sentry.captureRequestError;
