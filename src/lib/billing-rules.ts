/**
 * Smart rules over a plan's limit after a downgrade or a plan ending. The database does this in apply_plan
 * (migration 0045): the first `cap` switched-on rules keep working, later switched-on rules get
 * "paused_by_plan": true. Nothing is deleted; upgrading again un-pauses them. This is the same rule in TypeScript
 * (for saving rules, and tests). The public page must skip paused rules: `r.enabled && !r.paused_by_plan`.
 */
export interface PausableRule { enabled: boolean; paused_by_plan?: boolean }

export function pauseOverCap<T extends PausableRule>(rules: T[], cap: number | null): T[] {
  let on = 0;
  return rules.map((r) => {
    const { paused_by_plan: _drop, ...rest } = r;
    void _drop;
    if (!r.enabled) return rest as T;
    on++;
    return (cap !== null && on > cap ? { ...rest, paused_by_plan: true } : rest) as T;
  });
}

export const pausedCount = (rules: PausableRule[] | null | undefined) => (rules ?? []).filter((r) => r.paused_by_plan).length;

/** "2 rules are paused because your plan allows 1." (empty when none are paused) */
export function pausedRulesLine(rules: PausableRule[] | null | undefined, cap: number | null): string {
  const n = pausedCount(rules);
  if (!n || cap === null) return "";
  return `${n} ${n === 1 ? "rule is" : "rules are"} paused because your plan allows ${cap}.`;
}
