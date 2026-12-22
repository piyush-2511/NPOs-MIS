import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, number, resolution_text, decided_on, meeting_id, proposed_by, seconded_by, votes_for, votes_against, abstained, passed, follow_up_by, follow_up_due, follow_up_done_on, meeting:meetings(title, signed_at)' as const;
export const RESOLUTION_FILTERS = ['decided_on', 'follow'];
export const RESOLUTION_SORTS = ['decided_on', 'number'];

/** Inside an object, because a query that is returned from an async function would run at once. */
async function find(orgId: string, q: ListQuery) {
  let query = (await supabaseServer()).from('resolutions').select(COLUMNS, { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) { const s = `%${q.q.replace(/[%_\\,()"]/g, '')}%`; query = query.or(`resolution_text.ilike.${s},number.ilike.${s}`); }
  if (q.ranges.decided_on?.from) query = query.gte('decided_on', q.ranges.decided_on.from);
  if (q.ranges.decided_on?.to) query = query.lte('decided_on', q.ranges.decided_on.to);
  if (q.filters.follow?.[0] === 'open') query = query.not('follow_up_by', 'is', null).is('follow_up_done_on', null);
  if (q.filters.follow?.[0] === 'done') query = query.not('follow_up_done_on', 'is', null);
  const sort = q.sort ?? { key: 'decided_on', dir: 'desc' };
  return { query: query.order(sort.key, { ascending: sort.dir === 'asc' }).order('number', { ascending: false }).order('id') };
}
export async function listResolutions(orgId: string, q: ListQuery) {
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await (await find(orgId, q)).query.range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type Resolution = Awaited<ReturnType<typeof listResolutions>>['rows'][number];
export const allResolutions = async (orgId: string, q: ListQuery) => allRows((await find(orgId, q)).query);

export async function resolutionsOf(orgId: string, meetingId: string): Promise<Resolution[]> {
  const { data, error } = await (await supabaseServer()).from('resolutions').select(COLUMNS).eq('organization_id', orgId).eq('meeting_id', meetingId).order('number').order('id');
  if (error) throw error;
  return data;
}
