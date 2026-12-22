import 'server-only';
import { programNames } from '@/features/program-list/queries';
import { placeChain, placesUnder } from '@/features/place-list/queries';
import { can } from '@/lib/authz/can';
import type { Membership } from '@/lib/org/active-org';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type CampRow = {
  id: string; name: string; type_id: string | null; branch_id: string; department_id: string | null; provider_id: string | null; program_id: string | null;
  place_id: string | null; starts_on: string; ends_on: string; funder: string | null; donor_id: string | null; file_id: string | null; note: string | null; members: { count: number }[];
};
const COLUMNS = 'id, name, type_id, branch_id, department_id, provider_id, program_id, place_id, starts_on, ends_on, funder, donor_id, file_id, note, members:camp_members(count)';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

export async function campChoices(me: Membership, locale: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [branches, departments, providers, programs, lists, states, pickDonor] = await Promise.all([
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('departments').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('service_providers').select('id, name, active').eq('organization_id', org).order('name'),
    programNames(org), listValues(org, ['camp_type'], locale), placesUnder(org, null, ''), can('fundraising.donor.view'),
  ]);
  for (const r of [branches, departments, providers]) if (r.error) throw r.error;
  return { branches: branches.data!, departments: departments.data!, providers: providers.data!, programs, types: lists.camp_type, pickDonor, states: states.filter((s) => s.active) };
}
export type CampChoices = Awaited<ReturnType<typeof campChoices>>;

export async function listCamps(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('camps').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('name', like(q.q));
  for (const k of ['branch_id', 'department_id', 'provider_id', 'program_id', 'type_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  const r = q.ranges.on;
  if (r?.from) query = query.gte('starts_on', r.from);
  if (r?.to) query = query.lte('starts_on', r.to);
  const sort = q.sort ?? { key: 'starts_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('name').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as CampRow[], total: count ?? 0 };
}

export async function getCamp(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('camps').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const camp = data as unknown as CampRow;
  return { camp, place: await placeChain(orgId, camp.place_id) };
}

export type CampMember = { beneficiary_id: string; created_at: string; beneficiary: { id: string; name: string; file_no: string; phone: string | null } | null };

export async function campMembers(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('camp_members').select('beneficiary_id, created_at, beneficiary:beneficiaries(id, name, file_no, phone)').eq('camp_id', id).limit(5000);
  if (error) throw error;
  return (data as unknown as CampMember[]).sort((a, b) => (a.beneficiary?.name ?? '').localeCompare(b.beneficiary?.name ?? ''));
}
