import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export async function getOrganisation(me: Membership) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_details').select('*').eq('organization_id', me.organization.id).single();
  if (error) throw error;
  return { ...data, name: me.organization.name, short_name: me.organization.short_name };
}
export type Organisation = Awaited<ReturnType<typeof getOrganisation>>;

/** The NGO's own list of states, which the admin can change under Dropdown Lists. */
export async function stateNames(orgId: string): Promise<string[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('lookup_values').select('label, list:lookup_lists!inner(key)')
    .eq('organization_id', orgId).eq('list.key', 'state').eq('active', true).order('sort').order('label');
  if (error) throw error;
  return data.map((v) => v.label);
}

const BRANCH = 'id, name, code, reports_to, address_1, address_2, address_3, city, district, state, country, pin_code, contact_person, phone, fax, email, active';
/** Characters that mean something in a search filter. */
const plain = (s: string) => s.replace(/[%_,()"\\*]/g, ' ').trim();

export async function listBranches(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  let query = supabase.from('branches').select(BRANCH, { count: 'exact' }).eq('organization_id', org);
  const term = plain(q.q);
  if (term) query = query.or(`name.ilike.%${term}%,code.ilike.%${term}%,city.ilike.%${term}%`);
  const status = q.filters.status?.[0];
  if (status) query = query.eq('active', status === 'active');
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('active', { ascending: false }).order('name');
  const from = (q.page - 1) * q.size;
  const [branches, names] = await Promise.all([query.order('id').range(from, from + q.size - 1), branchNames(org)]);
  if (branches.error) throw branches.error;
  return { rows: branches.data, total: branches.count ?? 0, names };
}
export type BranchRow = Awaited<ReturnType<typeof listBranches>>['rows'][number];

export async function branchNames(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name');
  if (error) throw error;
  return data;
}

export async function getBranch(me: Membership, id: string): Promise<BranchRow | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('branches').select(BRANCH).eq('organization_id', me.organization.id).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function listDepartments(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('departments').select('id, name, active', { count: 'exact' }).eq('organization_id', me.organization.id);
  const term = plain(q.q);
  if (term) query = query.ilike('name', `%${term}%`);
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('active', { ascending: false }).order('name', { ascending: q.sort?.dir !== 'desc' }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type DepartmentRow = Awaited<ReturnType<typeof listDepartments>>['rows'][number];
