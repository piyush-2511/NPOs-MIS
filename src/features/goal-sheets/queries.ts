import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type GoalSheetRow = {
  id: string; name: string; beneficiary_id: string; starts_on: string; ends_on: string; owner_id: string; status_id: string; remarks: string | null;
  beneficiary: { id: string; name: string; file_no: string } | null; goals: { count: number }[];
};
export type Goal = { id: string; sort: number; goal: string; measure: string | null; baseline: number | null; target: number | null; achieved: number | null };
const COLUMNS = 'id, name, beneficiary_id, starts_on, ends_on, owner_id, status_id, remarks, beneficiary:beneficiaries(id, name, file_no), goals(count)';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

export async function listGoalSheets(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('goal_sheets').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (f('mine') !== '0') query = query.eq('owner_id', me.memberId);
  for (const k of ['status_id', 'owner_id', 'beneficiary_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  if (q.q) {
    const b = await supabase.from('beneficiaries').select('id').eq('organization_id', me.organization.id).ilike('name', like(q.q)).limit(500);
    if (b.error) throw b.error;
    query = b.data.length ? query.or(`name.ilike.${like(q.q)},beneficiary_id.in.(${b.data.map((r) => r.id).join(',')})`) : query.ilike('name', like(q.q));
  }
  const r = q.ranges.on;
  if (r?.from) query = query.gte('starts_on', r.from);
  if (r?.to) query = query.lte('starts_on', r.to);
  const sort = q.sort ?? { key: 'starts_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('name').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as GoalSheetRow[], total: count ?? 0 };
}

export async function getGoalSheet(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const [sheet, goals] = await Promise.all([
    supabase.from('goal_sheets').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle(),
    supabase.from('goals').select('id, sort, goal, measure, baseline, target, achieved').eq('sheet_id', id).order('sort'),
  ]);
  if (sheet.error) throw sheet.error;
  if (goals.error) throw goals.error;
  return sheet.data ? { sheet: sheet.data as unknown as GoalSheetRow, goals: goals.data as Goal[] } : null;
}
