import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export const MEMBER_FILTERS = ['type_id', 'fee', 'active'];
export const MEMBER_SORTS = ['name', 'number', 'joined_on'];
export type MemberRow = {
  id: string; number: string; name: string; type_id: string; email: string | null; phone: string | null; joined_on: string; fee: number; governing_body: boolean; active: boolean; remarks: string | null;
  year_start: string; payment_id: string | null; paid_on: string | null; paid_amount: number | null; fee_status: 'paid' | 'due' | 'none';
};

/** Inside an object, because a query that is returned from an async function would run at once. */
async function find(orgId: string, q: ListQuery) {
  let r = (await supabaseServer()).rpc('members_with_fees', { p_org: orgId }, { count: 'exact' });
  if (q.q) { const s = `%${q.q.replace(/[%_\\,()"]/g, '')}%`; r = r.or(`name.ilike.${s},number.ilike.${s},phone.ilike.${s}`); }
  if (q.filters.type_id?.[0]) r = r.eq('type_id', q.filters.type_id[0]);
  if (q.filters.fee?.[0]) r = r.eq('fee_status', q.filters.fee[0]);
  if (q.filters.active?.[0]) r = r.eq('active', q.filters.active[0] === 'yes');
  const sort = q.sort ?? { key: 'number', dir: 'asc' };
  return { query: r.order(sort.key as 'number', { ascending: sort.dir === 'asc' }).order('id') };
}
export async function listMembers(orgId: string, q: ListQuery) {
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await (await find(orgId, q)).query.range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as MemberRow[], total: count ?? 0 };
}
export const allMembers = async (orgId: string, q: ListQuery) => (await allRows((await find(orgId, q)).query)) as unknown as MemberRow[];

export async function feeAccounts(orgId: string) {
  const { data, error } = await (await supabaseServer()).rpc('fee_accounts', { p_org: orgId });
  if (error) throw error;
  return data;
}
