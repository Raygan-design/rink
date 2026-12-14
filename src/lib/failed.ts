/**
 * What to tell someone when a request threw before we got an answer (not when the server answered "no").
 * Only blames the connection when the device really is offline; otherwise says it is on our side, so nobody
 * hunts for a Wi‑Fi problem that is not there.
 * `what` is the plain action, e.g. "save that" or "delete those forms".
 */
export function whyFailed(what: string): string {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return `You are offline, so we couldn’t ${what}. Connect to the internet and try again.`;
  }
  return `We couldn’t ${what} because of a problem on our side. Nothing was lost. Try again in a moment, and if it keeps happening write to support@rinkbio.com.`;
}

/** Looks like text from the database or the network layer, not a sentence written for people. */
const TECHNICAL = /violates|row-level security|duplicate key|does not exist|syntax error|permission denied|schema cache|JWT|fetch failed|timeout|timed out|ECONN|ENOTFOUND|constraint|null value|invalid input|PGRST|\bpg_|deadlock|too many connections|relation "|column "/i;

/**
 * Last step of a server error: our own sentences pass through; database or network text is replaced with a plain
 * line (and the original is logged for us) so nobody sees "violates row-level security policy".
 */
export function plainError(message: string | undefined | null, what = "do that"): string {
  const m = (message ?? "").trim();
  if (m && !TECHNICAL.test(m)) return m;
  if (m) console.error("[error]", what, "·", m);
  return `We couldn’t ${what} because of a problem on our side. Nothing was lost. Try again in a moment, and if it keeps happening write to support@rinkbio.com.`;
}
