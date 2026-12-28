/**
 * Pages through a Supabase/PostgREST query so large catalogs are not
 * silently cut off at the server's default row limit (usually 1000).
 *
 * The caller must pass a stable order (for example `order("id")`) so pages
 * do not skip or repeat rows.
 */
export const SUPABASE_PAGE_SIZE = 1000;

export interface PageResponse<T> {
  data: T[] | null;
  error: { message: string } | null;
}

export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResponse<T>>,
): Promise<{ rows: T[]; error: string | null }> {
  const rows: T[] = [];

  for (let from = 0; ; from += SUPABASE_PAGE_SIZE) {
    const { data, error } = await fetchPage(
      from,
      from + SUPABASE_PAGE_SIZE - 1,
    );
    if (error) return { rows, error: error.message };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < SUPABASE_PAGE_SIZE) return { rows, error: null };
  }
}
