import 'server-only';
import { can } from '@/lib/authz/can';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, name, theme_id, funder, donor_id, branch_id, manager_id, status_id, starts_on, ends_on, sanctioned_amount, target_beneficiaries, description' as const;

/** What the program form and the search box need. */
export async function programChoices(me: Membership, locale: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [lists, people, branches, pickDonor] = await Promise.all([
    listValues(org, ['program_theme', 'program_status'], locale),
    colleagues(org),
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    can('fundraising.donor.view'),
  ]);
  if (branches.error) throw branches.error;
  return {
    themes: lists.program_theme, statuses: lists.program_status, pickDonor, branches: branches.data,
    people: people.map((p) => ({ id: p.memberId, name: p.name, active: p.active })),
  };
}
export type ProgramChoices = Awaited<ReturnType<typeof programChoices>>;

export async function listPrograms(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('programs').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('name', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  for (const key of ['theme_id', 'branch_id', 'status_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]);
  if (q.ranges.starts?.from) query = query.gte('starts_on', q.ranges.starts.from);
  if (q.ranges.starts?.to) query = query.lte('starts_on', q.ranges.starts.to);
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('starts_on', { ascending: false });
  const from = (q.page - 1) * q.size;
  const { data, error, count } = await query.order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type ProgramRow = Awaited<ReturnType<typeof listPrograms>>['rows'][number];

export async function getProgram(me: Membership, id: string): Promise<ProgramRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('programs').select(COLUMNS).eq('organization_id', me.organization.id).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Names for the program box of other forms. `isOpen` is false for completed programs. */
export async function programNames(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('program_choices', { p_org: orgId });
  if (error) throw error;
  return data.map((p) => ({ id: p.id, name: p.name, active: p.is_open }));
}
export type ProgramName = { id: string; name: string; active: boolean };
