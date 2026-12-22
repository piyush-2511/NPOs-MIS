import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export const FILING_FILTERS = ['type_id', 'state', 'owner_id'];
export const FILING_SORTS = ['due_on', 'period'];

/** Inside an object, because a query that is returned from an async function would run at once. */
async function find(orgId: string, q: ListQuery, today: string) {
  let query = (await supabaseServer()).from('compliance_filings').select('id, type_id, period, due_on, owner_id, status, filed_on, acknowledgement, remarks, file_id, file:files(name)', { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) { const s = `%${q.q.replace(/[%_\\,()"]/g, '')}%`; query = query.or(`period.ilike.${s},acknowledgement.ilike.${s}`); }
  if (q.filters.type_id?.[0]) query = query.eq('type_id', q.filters.type_id[0]);
  if (q.filters.owner_id?.[0]) query = query.eq('owner_id', q.filters.owner_id[0]);
  const state = q.filters.state?.[0];
  if (state === 'filed') query = query.eq('status', 'filed');
  if (state === 'open' || state === 'overdue') query = query.neq('status', 'filed');
  if (state === 'overdue') query = query.lt('due_on', today);
  const sort = q.sort ?? { key: 'due_on', dir: state === 'filed' ? 'desc' : 'asc' };
  return { query: query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id') };
}
export async function listFilings(orgId: string, q: ListQuery, today: string) {
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await (await find(orgId, q, today)).query.range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type Filing = Awaited<ReturnType<typeof listFilings>>['rows'][number];
export const allFilings = async (orgId: string, q: ListQuery, today: string) => allRows((await find(orgId, q, today)).query);
