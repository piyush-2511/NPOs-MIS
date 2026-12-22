import 'server-only';
import { programNames } from '@/features/program-list/queries';
import type { Membership } from '@/lib/org/active-org';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type ExternalRow = {
  id: string; name: string; branch_id: string; location: string | null; department_id: string | null; category_id: string | null; program_id: string | null;
  participants: number | null; starts_on: string; ends_on: string; trainer: string | null; contribution_cash: number; contribution_kind: string | null;
  outcome: string | null; follow_up: string | null; file_id: string | null;
};
const COLUMNS = 'id, name, branch_id, location, department_id, category_id, program_id, participants, starts_on, ends_on, trainer, contribution_cash, contribution_kind, outcome, follow_up, file_id';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

export async function externalChoices(me: Membership, locale: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [branches, departments, programs, lists] = await Promise.all([
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('departments').select('id, name, active').eq('organization_id', org).order('name'),
    programNames(org), listValues(org, ['program_category'], locale),
  ]);
  if (branches.error) throw branches.error;
  if (departments.error) throw departments.error;
  return { branches: branches.data, departments: departments.data, programs, categories: lists.program_category };
}
export type ExternalChoices = Awaited<ReturnType<typeof externalChoices>>;

export async function listExternal(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('external_programs').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.or(`name.ilike.${like(q.q)},location.ilike.${like(q.q)},trainer.ilike.${like(q.q)}`);
  for (const k of ['branch_id', 'department_id', 'category_id', 'program_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  const r = q.ranges.on;
  if (r?.from) query = query.gte('starts_on', r.from);
  if (r?.to) query = query.lte('starts_on', r.to);
  const sort = q.sort ?? { key: 'starts_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('name').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as ExternalRow[], total: count ?? 0 };
}

export async function getExternal(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('external_programs').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as ExternalRow | null;
}
