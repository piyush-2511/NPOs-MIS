import 'server-only';

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;

/** Supabase answers with at most 1,000 rows. Totals and files need all of them, so this asks page by page. */
export async function everyRow<T>(page: (from: number, to: number) => Page<T>, max = 20_000): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return rows;
}
