/**
 * The database hands back at most 1,000 rows per request, and quietly stops there. This reads a query page by
 * page (up to `ceiling` rows) so a long list is not cut short without anyone knowing.
 * `make` must give a fresh query each time, with a fixed order, that takes a row range.
 */
export interface Pageable<T> {
  range: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message?: string } | null }>;
}

export const PAGE_SIZE = 1000;

export async function pageThrough<T>(make: () => Pageable<T>, ceiling = 20_000, size = PAGE_SIZE): Promise<{ rows: T[]; capped: boolean; error: string | null }> {
  const rows: T[] = [];
  for (let from = 0; from < ceiling; from += size) {
    const to = Math.min(from + size, ceiling) - 1;
    const { data, error } = await make().range(from, to);
    if (error) return { rows, capped: false, error: error.message ?? "error" };
    const got = data ?? [];
    rows.push(...got);
    if (got.length < to - from + 1) return { rows, capped: false, error: null };
  }
  // read exactly `ceiling` rows and the last page was full: there may be more
  return { rows, capped: true, error: null };
}
