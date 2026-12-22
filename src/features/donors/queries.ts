import 'server-only';
import type { FlexEntry } from '@/components/patterns/FlexTabs';
import { keyedHash } from '@/lib/crypto/keyed-hash';
import { loadFlexForm } from '@/lib/forms/flex';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';
import { PAN } from './schema';

const COLUMNS = 'id, file_no, name, type_id, registered_on, status_id, tax_status_id, phone, email, data, trashed_at, updated_at' as const;
export const DONOR_SORTS = ['name', 'file_no', 'registered_on'];
export const DONOR_FILTERS = ['by', 'type_id', 'status_id', 'tax_status_id', 'category', 'source', 'registered', 'trash'];
/** Where "Search by" looks. PAN needs the whole number, because PANs are kept encrypted. */
export const DONOR_SEARCH_BY = ['name', 'file_no', 'email', 'phone', 'pan'] as const;

export async function donorChoices(orgId: string, locale: string) {
  const [form, lists] = await Promise.all([loadFlexForm(orgId, 'donor', locale), listValues(orgId, ['donor_status', 'donor_tax_status'], locale)]);
  return { form, statuses: lists.donor_status, taxStatuses: lists.donor_tax_status };
}
export type DonorChoices = Awaited<ReturnType<typeof donorChoices>>;

export type DonorRow = {
  id: string; file_no: string; name: string; type_id: string; registered_on: string; status_id: string; tax_status_id: string;
  phone: string | null; email: string | null; data: Record<string, unknown>; trashed_at: string | null; updated_at: string;
};
const like = (s: string) => `%${s.replace(/[%_\\]/g, '\\$&')}%`;

/** `canPan` is the right to see PANs. Without it a search by PAN finds nothing. */
export async function listDonors(me: Membership, q: ListQuery, canPan: boolean) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  const by = (DONOR_SEARCH_BY as readonly string[]).includes(f('by') ?? '') ? f('by')! : 'name';
  let ids: string[] | null = null;
  if (q.q && by === 'pan') {
    const pan = q.q.replace(/\s/g, '').toUpperCase();
    if (!canPan || !PAN.test(pan)) return { rows: [] as DonorRow[], total: 0 };
    const { data, error } = await supabase.from('donor_private').select('donor_id').eq('organization_id', me.organization.id).eq('pan_hash', keyedHash('pan', pan));
    if (error) throw error;
    ids = data.map((d) => d.donor_id);
    if (!ids.length) return { rows: [] as DonorRow[], total: 0 };
  }
  let query = supabase.from('donors').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  query = f('trash') === '1' ? query.not('trashed_at', 'is', null) : query.is('trashed_at', null);
  if (ids) query = query.in('id', ids);
  else if (q.q) query = query.ilike(by as 'name', like(q.q));
  for (const key of ['type_id', 'status_id', 'tax_status_id'] as const) if (f(key)) query = query.eq(key, f(key)!);
  for (const key of ['category', 'source'] as const) if (f(key)) query = query.eq(`data->>${key}`, f(key)!);
  if (q.ranges.registered?.from) query = query.gte('registered_on', q.ranges.registered.from);
  if (q.ranges.registered?.to) query = query.lte('registered_on', q.ranges.registered.to);
  const sort = q.sort ?? { key: 'registered_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('file_no', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as DonorRow[], total: count ?? 0 };
}

export async function getDonor(orgId: string, id: string): Promise<DonorRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donors').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as DonorRow | null;
}

export async function donorEntries(id: string): Promise<FlexEntry[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_entries').select('id, section_id, is_list, data, created_at').eq('donor_id', id).order('created_at');
  if (error) throw error;
  return data as FlexEntry[];
}

/** Only the last 4 characters. The numbers themselves are never sent to the browser. */
export async function donorIds(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_private').select('pan_last4, other_id_type, other_id_last4').eq('donor_id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export type DonorIds = Awaited<ReturnType<typeof donorIds>>;

/** The last three donations of each donor on the page, for the side panel. */
export async function recentDonations(donorIdList: string[]) {
  if (!donorIdList.length) return {};
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donations').select('id, donor_id, donated_on, amount_inr, status:lookup_values!donations_organization_id_status_id_fkey(label)').in('donor_id', donorIdList).order('donated_on', { ascending: false }).limit(1000);
  if (error) throw error;
  const out: Record<string, { id: string; donated_on: string; amount_inr: number; status: string }[]> = {};
  for (const d of data) if ((out[d.donor_id] ??= []).length < 3) out[d.donor_id]!.push({ id: d.id, donated_on: d.donated_on, amount_inr: Number(d.amount_inr), status: d.status?.label ?? '' });
  return out;
}
export type RecentDonations = Awaited<ReturnType<typeof recentDonations>>;

export async function upcomingOccasions(orgId: string, days: number) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('upcoming_occasions', { p_org: orgId, p_days: days });
  if (error) throw error;
  return data;
}

/** A donor for a form that already knows who it is about, such as "Donate" from the donor file. */
export async function chosenDonor(orgId: string, id: string | undefined) {
  const d = id ? await getDonor(orgId, id) : null;
  return d && !d.trashed_at ? { id: d.id, name: `${d.name} (${d.file_no})`, tax_status_id: d.tax_status_id } : null;
}
