import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';

const REQUEST = 'id, employee_id, type_id, starts_on, ends_on, half_day, days, reason, status, decided_by, decided_at, decision_note, created_at' as const;
export type LeaveRow = { id: string; employee_id: string; type_id: string; starts_on: string; ends_on: string; half_day: boolean; days: number; reason: string | null; status: string; decided_by: string | null; decided_at: string | null; decision_note: string | null; created_at: string };

export async function hrPeople(orgId: string) {
  const supabase = await supabaseServer();
  const data = await allRows(supabase.rpc('hr_people', { p_org: orgId }).order('name').order('id'));
  return data as (Omit<(typeof data)[number], 'left_on'> & { left_on: string | null })[];
}
export type HrPerson = Awaited<ReturnType<typeof hrPeople>>[number];

export async function leaveTypes(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('leave_types').select('id, name, name_hi, days_per_year, paid, counts_every_day, active').eq('organization_id', orgId).order('sort').order('name');
  if (error) throw error;
  return data;
}
export type LeaveType = Awaited<ReturnType<typeof leaveTypes>>[number];

/** For the leave year of `day`. Without an employee: everyone this person may see. `allowed` is null when there is no limit. */
export async function leaveBalances(orgId: string, employeeId?: string, day?: string) {
  const supabase = await supabaseServer();
  const data = await allRows(supabase.rpc('leave_balance', { p_org: orgId, p_employee: employeeId, p_day: day }).order('employee_id').order('type_id'));
  return data as { employee_id: string; type_id: string; allowed: number | null; taken: number; waiting: number }[];
}
export type LeaveBalance = Awaited<ReturnType<typeof leaveBalances>>[number];

export async function leaveOf(employeeId: string): Promise<LeaveRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('leave_requests').select(REQUEST).eq('employee_id', employeeId).order('starts_on', { ascending: false }).limit(200);
  if (error) throw error;
  return data;
}

export async function listLeave(orgId: string, q: { page: number; size: number; filters: Record<string, string[] | undefined> }) {
  const supabase = await supabaseServer();
  let query = supabase.from('leave_requests').select(REQUEST, { count: 'exact' }).eq('organization_id', orgId);
  for (const key of ['status', 'employee_id', 'type_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]!);
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('starts_on', { ascending: false }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as LeaveRow[], total: count ?? 0 };
}
export async function pendingLeave(orgId: string): Promise<LeaveRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('leave_requests').select(REQUEST).eq('organization_id', orgId).eq('status', 'pending').order('starts_on').limit(200);
  if (error) throw error;
  return data;
}

export async function holidaysBetween(orgId: string, from: string, to: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('holidays').select('id, name, name_hi, day, kind, branch_id').eq('organization_id', orgId).gte('day', from).lte('day', to).order('day').order('name');
  if (error) throw error;
  return data;
}
export type HolidayRow = Awaited<ReturnType<typeof holidaysBetween>>[number];

export async function hrSettings(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('hr_settings').select('weekly_off, half_day_unpaid, salary_category_id').eq('organization_id', orgId).maybeSingle();
  if (error) throw error;
  return data ?? { weekly_off: [7], half_day_unpaid: false, salary_category_id: null };
}
export type HrSettings = Awaited<ReturnType<typeof hrSettings>>;
