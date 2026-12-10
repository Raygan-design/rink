/**
 * "I have paid this" on a public invoice: at most CLAIM_LIMIT taps an hour per invoice. The first claim is kept;
 * a later one only replaces it (amount, reference) when it comes from the same visitor (same browser cookie),
 * so a stranger with the link can't change what the client said. Pure, so it can be tested.
 */
export const CLAIM_LIMIT = 5;
const HOUR = 3600_000;

export interface ClaimState { at: string | null; count: number; window: string | null; visitor: string | null }
export type ClaimDecision =
  | { ok: false }
  | { ok: true; write: "first" | "replace" | "keep"; count: number; window: string };

export function decideClaim(s: ClaimState, visitor: string, now = new Date()): ClaimDecision {
  const sameWindow = !!s.window && now.getTime() - new Date(s.window).getTime() < HOUR;
  const window = sameWindow ? s.window! : now.toISOString();
  const used = sameWindow ? s.count : 0;
  if (used >= CLAIM_LIMIT) return { ok: false };
  const write = !s.at ? "first" : s.visitor && s.visitor === visitor ? "replace" : "keep";
  return { ok: true, write, count: used + 1, window };
}
