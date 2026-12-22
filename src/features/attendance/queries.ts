import 'server-only';
import { hrPeople, hrSettings, holidaysBetween } from '@/features/leave/queries';
import { monthDays, registerRow, type LeaveSpan } from '@/lib/hr/calendar';
import { supabaseServer } from '@/lib/supabase/server';
import { allRows } from '@/lib/supabase/all-rows';

export async function approvedLeave(orgId: string, from: string, to: string) {
  const supabase = await supabaseServer();
  return allRows(supabase.rpc('approved_leave', { p_org: orgId, p_from: from, p_to: to }).order('employee_id').order('starts_on'));
}

/** Everyone who was employed on this day, with the saved mark. */
export async function attendanceDay(orgId: string, day: string) {
  const supabase = await supabaseServer();
  const [people, marks, leave, holidays, settings] = await Promise.all([
    hrPeople(orgId), allRows(supabase.from('attendance').select('employee_id, mark').eq('organization_id', orgId).eq('day', day).order('employee_id')), approvedLeave(orgId, day, day), holidaysBetween(orgId, day, day), hrSettings(orgId)]);
  return { people: people.filter((p) => p.joined_on <= day && (!p.left_on || p.left_on >= day)), marks: Object.fromEntries(marks.map((m) => [m.employee_id, m.mark])), leave, holidays, weeklyOff: settings.weekly_off };
}

export async function register(orgId: string, month: string, today: string, branchId?: string) {
  const supabase = await supabaseServer();
  const days = monthDays(month);
  const [from, to] = [days[0]!, days.at(-1)!];
  const [people, marks, leave, holidays, settings] = await Promise.all([
    hrPeople(orgId), allRows(supabase.from('attendance').select('employee_id, day, mark').eq('organization_id', orgId).gte('day', from).lte('day', to).order('day').order('employee_id')),
    approvedLeave(orgId, from, to), holidaysBetween(orgId, from, to), hrSettings(orgId)]);
  const byKey = new Map(marks.map((m) => [`${m.employee_id} ${m.day}`, m.mark]));
  const rows = people.filter((p) => (!branchId || p.branch_id === branchId) && p.joined_on <= to && (!p.left_on || p.left_on >= from))
    .map((p) => ({ id: p.id, name: p.name, code: p.code, ...registerRow(p, days, byKey, leave as LeaveSpan[], holidays, settings.weekly_off, today) }));
  return { days, rows };
}
export type Register = Awaited<ReturnType<typeof register>>;

/** The register row of one person, for "My work". */
export async function myRegister(orgId: string, person: { id: string; branch_id: string; joined_on: string; left_on: string | null }, month: string, today: string) {
  const supabase = await supabaseServer();
  const days = monthDays(month);
  const [from, to] = [days[0]!, days.at(-1)!];
  const [marks, leave, holidays, settings] = await Promise.all([
    supabase.from('attendance').select('day, mark').eq('employee_id', person.id).gte('day', from).lte('day', to), approvedLeave(orgId, from, to), holidaysBetween(orgId, from, to), hrSettings(orgId)]);
  if (marks.error) throw marks.error;
  return { days, ...registerRow(person, days, new Map(marks.data.map((m) => [`${person.id} ${m.day}`, m.mark])), leave as LeaveSpan[], holidays, settings.weekly_off, today) };
}
