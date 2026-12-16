/**
 * What to tell someone when a request threw before we got an answer (not when the server answered "no").
 * Three cases, and we only say what we really know:
 *  - the device is offline: say so (we know that much).
 *  - online but the request still failed: we CAN'T tell whose fault it was, so we blame no one: say what
 *    didn't happen and what to do next (try again; support if it repeats). No "it may be your connection".
 * `what` is the plain action, e.g. "save that" or "delete those forms".
 */
export function whyFailed(what: string): string {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return `You are offline, so we couldn’t ${what}. Connect to the internet and try again.`;
  }
  return `We couldn’t ${what}. Try again, and if it keeps happening write to support@rinkbio.com.`;
}

/** Looks like text from the database or the network layer, not a sentence written for people. */
const TECHNICAL = /violates|row-level security|duplicate key|does not exist|syntax error|permission denied|schema cache|JWT|fetch failed|timeout|timed out|ECONN|ENOTFOUND|constraint|null value|invalid input|PGRST|\bpg_|deadlock|too many connections|relation "|column "/i;

/**
 * Last step of a server error: our own sentences pass through; database or network text is replaced with a plain
 * line (and the original is logged for us) so nobody sees "violates row-level security policy". The server did
 * answer, so saying "on our side" is true here.
 */
export function plainError(message: string | undefined | null, what = "do that"): string {
  const m = (message ?? "").trim();
  if (m && !TECHNICAL.test(m)) return m;
  if (m) console.error("[error]", what, "·", m);
  // the server answered with an error of its own, so this one really is on our side
  return `We couldn’t ${what} because of a problem on our side, not yours. Try again in a moment, and if it keeps happening write to support@rinkbio.com.`;
}
