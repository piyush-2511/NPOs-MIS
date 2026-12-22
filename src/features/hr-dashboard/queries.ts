import 'server-only';
import { attendanceDay } from '@/features/attendance/queries';
import { missingPapers } from '@/features/employees/queries';
import { holidaysBetween } from '@/features/leave/queries';
import { sumMoney } from '@/lib/finance/money';
import { addDays } from '@/lib/hr/calendar';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';

/** Everything the HR dashboard shows. `pay` and `leave` only when the person may see them; the database checks it again. */
export async function hrNumbers(orgId: string, today: string, may: { pay: boolean; leave: boolean }) {
  const supabase = await supabaseServer();
  const count = (q: PromiseLike<{ count: number | null; error: unknown }>) => q.then((r) => { if (r.error) throw r.error; return r.count ?? 0; });
  const [staff, day, missing, holidays, waiting, inductions, pay] = await Promise.all([
    allRows(supabase.from('employees').select('id, name, department_id, data, joined_on, probation_ends_on, left_on, status:lookup_values!employees_organization_id_status_id_fkey(behaviour)').eq('organization_id', orgId).not('code', 'is', null).order('name').order('id')),
    attendanceDay(orgId, today), missingPapers(orgId), holidaysBetween(orgId, today, addDays(today, 120)),
    may.leave ? count(supabase.from('leave_requests').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', 'pending')) : 0,
    count(supabase.from('inductions').select('employee_id', { count: 'exact', head: true }).eq('organization_id', orgId).is('finished_at', null)),
    may.pay ? allRows(supabase.from('employee_pay').select('employee_id, starts_on, basic, hra, other_allowance').eq('organization_id', orgId).lte('starts_on', today).order('starts_on').order('id')) : [],
  ]);
  const active = staff.filter((e) => e.status?.behaviour !== 'left' && (!e.left_on || e.left_on >= today) && e.joined_on <= today);
  const ids = new Set(active.map((e) => e.id));
  // Sorted by month, so the last one kept for each person is the one that counts now.
  const now = new Map(pay.map((p) => [p.employee_id, sumMoney([p.basic, p.hra, p.other_allowance])]));
  const soon = addDays(today, 30);
  return {
    active, inductions, waiting,
    present: Object.entries(day.marks).filter(([id, m]) => ids.has(id) && m !== 'absent').length, marked: Object.keys(day.marks).length > 0,
    onLeave: new Set(day.leave.map((l) => l.employee_id)).size,
    missing: active.filter((e) => missing.has(e.id)).map((e) => ({ id: e.id, name: e.name, n: missing.get(e.id)!.length })),
    noPay: may.pay ? active.filter((e) => !now.has(e.id)).map((e) => ({ id: e.id, name: e.name })) : [],
    probation: active.filter((e) => e.probation_ends_on && e.probation_ends_on >= today && e.probation_ends_on <= soon).map((e) => ({ id: e.id, name: e.name, on: e.probation_ends_on! })),
    salary: sumMoney(active.map((e) => now.get(e.id) ?? 0)), holiday: holidays[0] ?? null,
  };
}
