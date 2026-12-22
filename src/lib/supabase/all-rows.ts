import 'server-only';

type Page<T> = PromiseLike<{ data: T[] | null; error: unknown }>;
const SIZE = 1000;

/**
 * Every row of a query, for reports and downloads. Supabase gives at most 1,000 rows at a time and does not say when it
 * leaves some out, so this asks again until all are there. The query must end with an order that has no ties, such as `id`.
 */
export async function allRows<T>(query: { range: (from: number, to: number) => Page<T> }, max = 100_000): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; from < max; from += SIZE) {
    const { data, error } = await query.range(from, from + SIZE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < SIZE) break;
  }
  return out;
}
