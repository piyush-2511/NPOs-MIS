import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type BatchRow = {
  id: string; name: string; branch_id: string; program_id: string | null; formed_on: string; description: string | null; closed_on: string | null; close_note: string | null;
  coordinators: { member_id: string; sort: number }[]; members: { count: number }[];
};
const COLUMNS = 'id, name, branch_id, program_id, formed_on, description, closed_on, close_note, coordinators:batch_coordinators(member_id, sort), members:batch_members(count)';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

export async function listBatches(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  const coordinator = f('coordinator');
  let query = supabase.from('batches')
    .select(coordinator ? `${COLUMNS}, c:batch_coordinators!inner(member_id)` : COLUMNS, { count: 'exact' })
    .eq('organization_id', me.organization.id);
  query = f('closed') === '1' ? query.not('closed_on', 'is', null) : query.is('closed_on', null);
  if (coordinator) query = query.eq('c.member_id', coordinator);
  if (q.q) query = query.ilike('name', like(q.q));
  for (const k of ['branch_id', 'program_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  const r = q.ranges.formed;
  if (r?.from) query = query.gte('formed_on', r.from);
  if (r?.to) query = query.lte('formed_on', r.to);
  const sort = q.sort ?? { key: 'formed_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('name').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as BatchRow[], total: count ?? 0 };
}

export async function getBatch(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('batches').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as BatchRow | null;
}

export type MemberRow = { id: string; joined_on: string; left_on: string | null; outcome: string | null; beneficiary: { id: string; name: string; file_no: string; phone: string | null } | null };

export async function batchMembers(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('batch_members')
    .select('id, joined_on, left_on, outcome, beneficiary:beneficiaries(id, name, file_no, phone)').eq('batch_id', id).order('joined_on').limit(1000);
  if (error) throw error;
  return (data as unknown as MemberRow[]).sort((a, b) => Number(!!a.left_on) - Number(!!b.left_on) || (a.beneficiary?.name ?? '').localeCompare(b.beneficiary?.name ?? ''));
}

/** Counts of the work done with one batch, for its page. */
export async function batchWork(id: string) {
  const supabase = await supabaseServer();
  const head = { count: 'exact', head: true } as const;
  const [scheduled, availed, sessions, assessments] = await Promise.all([
    supabase.from('service_schedules').select('id', head).eq('batch_id', id).eq('status', 'scheduled'),
    supabase.from('service_deliveries').select('id', head).eq('batch_id', id),
    supabase.from('service_sessions').select('id', head).eq('batch_id', id),
    supabase.from('assessments').select('id', head).eq('batch_id', id),
  ]);
  return { scheduled: scheduled.count ?? 0, availed: availed.count ?? 0, sessions: sessions.count ?? 0, assessments: assessments.count ?? 0 };
}
