import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type BoardUpdate = { id: string; name: string; description: string; startsOn: string; endsOn: string; isNew: boolean };
export type FlashUpdateRow = {
  id: string; audience: string; branch_id: string | null; department_id: string | null; name: string; description: string;
  starts_on: string; ends_on: string; active: boolean;
};

/** The updates that the signed-in person gets today, for the icon in the top bar. */
export async function myFlashUpdates(orgId: string): Promise<BoardUpdate[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('my_flash_updates', { p_org: orgId });
  if (error) throw error;
  return data.map((u) => ({ id: u.id, name: u.name, description: u.description, startsOn: u.starts_on, endsOn: u.ends_on, isNew: u.is_new }));
}

/** The Admin list. The page checks 'admin.flash_updates' first. */
export async function listFlashUpdates(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  let query = supabase
    .from('flash_updates')
    .select('id, audience, branch_id, department_id, name, description, starts_on, ends_on, active', { count: 'exact' })
    .eq('organization_id', org);
  const audience = q.filters.audience?.[0];
  if (audience) query = query.eq('audience', audience);
  // Shows every update that runs at some time between the two dates.
  if (q.ranges.dates?.from) query = query.gte('ends_on', q.ranges.dates.from);
  if (q.ranges.dates?.to) query = query.lte('starts_on', q.ranges.dates.to);
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('starts_on', { ascending: false });
  const from = (q.page - 1) * q.size;
  const [updates, branches, departments] = await Promise.all([
    query.order('id').range(from, from + q.size - 1),
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('departments').select('id, name, active').eq('organization_id', org).order('name'),
  ]);
  for (const r of [updates, branches, departments]) if (r.error) throw r.error;
  return { rows: updates.data as FlashUpdateRow[], total: updates.count ?? 0, branches: branches.data!, departments: departments.data! };
}
