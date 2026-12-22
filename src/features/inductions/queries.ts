import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

/** Running inductions first, then the ones that were finished lately. */
export async function listInductions(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('inductions').select('employee_id, done, finished_at, created_at, employee:employees!inner(name, code, joined_on, type_id, branch_id)')
    .eq('organization_id', orgId).order('finished_at', { ascending: false, nullsFirst: true }).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data;
}
export type InductionRow = Awaited<ReturnType<typeof listInductions>>[number];

export async function getInduction(employeeId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('inductions').select('done, policies, policies_on, finished_at, finished_by').eq('employee_id', employeeId).maybeSingle();
  if (error) throw error;
  return data;
}
