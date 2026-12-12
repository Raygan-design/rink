/** The database hands back at most 1,000 rows per question, however high a limit is asked for. */
export const DB_PAGE = 1000;

type Answer<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Reads rows page by page (1,000 at a time) until there are no more or `cap` rows are in, so a long list is never cut at
 * 1,000 without anyone saying so. `make(from, to)` must give a fresh query with a STABLE order (add the id as a last
 * sort key) and `.range(from, to)` applied. `capped` is true when rows were left behind because the cap was reached.
 */
export async function readAllRows<T>(make: (from: number, to: number) => Answer<T>, cap: number, page = DB_PAGE): Promise<{ data: T[]; error: { message: string } | null; capped: boolean }> {
  const all: T[] = [];
  for (let from = 0; from < cap; from += page) {
    const to = Math.min(from + page, cap) - 1;
    const { data, error } = await make(from, to);
    if (error) return { data: all, error, capped: false };
    const got = data ?? [];
    all.push(...got);
    if (got.length < to - from + 1) return { data: all, error: null, capped: false };
  }
  // the last page was full and the cap is reached: there may be more
  return { data: all, error: null, capped: true };
}

/** "Showing the newest 20,000 of at least 20,000" without a lie about how many there really are. */
export const showingFirst = (n: number, what: string) => `Showing the first ${n.toLocaleString("en-GB")} ${what}. Older ones are not listed here.`;
