import 'server-only';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, donor_id, donated_on, item_id, quantity, unit_id, description, value_inr, remarks, cancelled_at, cancel_reason' as const;

export const inKindLists = (orgId: string, locale: string) => listValues(orgId, ['in_kind_item', 'in_kind_unit'], locale);
export type InKindLists = Awaited<ReturnType<typeof inKindLists>>;

export async function listInKind(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('in_kind_donations').select(`${COLUMNS}, donor:donors!inner(name, phone, type_id), receipts:donation_receipts(number, cancelled_at)`, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('donor.name', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  if (f('item_id')) query = query.eq('item_id', f('item_id')!);
  if (f('type')) query = query.eq('donor.type_id', f('type')!);
  if (q.ranges.on?.from) query = query.gte('donated_on', q.ranges.on.from);
  if (q.ranges.on?.to) query = query.lte('donated_on', q.ranges.on.to);
  const sort = q.sort ?? { key: 'donated_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('created_at', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type InKindRow = Awaited<ReturnType<typeof listInKind>>['rows'][number];

export async function getInKind(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('in_kind_donations').select(`${COLUMNS}, donor:donors(id, name, file_no, email)`).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export type InKind = NonNullable<Awaited<ReturnType<typeof getInKind>>>;

export async function inKindOf(donorId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('in_kind_donations').select(`${COLUMNS}, receipts:donation_receipts(number, cancelled_at)`).eq('donor_id', donorId).order('donated_on', { ascending: false }).limit(500);
  if (error) throw error;
  return data;
}
