import 'server-only';
import { cache } from 'react';
import type { FlexEntry } from '@/components/patterns/FlexTabs';
import { loadFlexForm } from '@/lib/forms/flex';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, code, type_id, name, phone, email, photo_file_id, designation_id, department_id, branch_id, reports_to, joined_on, probation_ends_on, left_on, left_reason, pay_basis, fcra_funded, status_id, member_id, data, updated_at' as const;
export const EMPLOYEE_FILTERS = ['department_id', 'branch_id', 'status_id', 'type_id', 'designation_id'];
export const EMPLOYEE_SORTS = ['name', 'code', 'joined_on'];
const UUID = /^[0-9a-f-]{36}$/i;

export type EmployeeRow = {
  id: string; code: string | null; type_id: string; name: string; phone: string | null; email: string | null; photo_file_id: string | null; designation_id: string | null; department_id: string | null; branch_id: string; reports_to: string | null;
  joined_on: string; probation_ends_on: string | null; left_on: string | null; left_reason: string | null; pay_basis: string; fcra_funded: boolean; status_id: string | null; member_id: string | null; data: Record<string, unknown>; updated_at: string;
};

export async function employeeChoices(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const [form, lists, branches, departments, people] = await Promise.all([
    loadFlexForm(orgId, 'employee', locale), listValues(orgId, ['designation', 'employee_status', 'staff_document', 'staff_policy'], locale),
    supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name'), supabase.from('departments').select('id, name, active').eq('organization_id', orgId).order('name'), colleagues(orgId),
  ]);
  if (branches.error) throw branches.error;
  if (departments.error) throw departments.error;
  return { form, lists, branches: branches.data, departments: departments.data, members: people.map((p) => ({ id: p.memberId, name: p.name, active: p.active })) };
}
export type EmployeeChoices = Awaited<ReturnType<typeof employeeChoices>>;

export async function listEmployees(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('employees').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id).not('code', 'is', null);
  if (q.q) { const s = `%${q.q.replace(/[%_\\,()"]/g, '')}%`; query = query.or(`name.ilike.${s},code.ilike.${s},phone.ilike.${s}`); }
  for (const key of ['department_id', 'branch_id', 'status_id', 'type_id', 'designation_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]!);
  const sort = q.sort ?? { key: 'code', dir: 'asc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as EmployeeRow[], total: count ?? 0 };
}

export async function getEmployee(orgId: string, id: string): Promise<EmployeeRow | null> {
  if (!UUID.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employees').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as EmployeeRow | null;
}

/** Names for pickers. Those who left are marked as not active, and stay visible where they were chosen before. */
export async function employeeNames(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employees').select('id, name, code, branch_id, joined_on, left_on, status:lookup_values!employees_organization_id_status_id_fkey(behaviour)').eq('organization_id', orgId).not('code', 'is', null).order('name').limit(1000);
  if (error) throw error;
  return data.map((e) => ({ id: e.id, name: `${e.name} (${e.code})`, short: e.name, branch_id: e.branch_id, joined_on: e.joined_on, left_on: e.left_on, active: e.status?.behaviour !== 'left' }));
}
export type EmployeeName = Awaited<ReturnType<typeof employeeNames>>[number];

export async function employeeEntries(id: string): Promise<FlexEntry[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employee_entries').select('id, section_id, is_list, data, created_at').eq('employee_id', id).order('created_at');
  if (error) throw error;
  return data as FlexEntry[];
}

/** Only the last characters of the encrypted numbers. */
export async function employeePrivate(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employee_private').select('pan_last4, aadhaar_last4, uan, esi_number, bank_name, account_holder, account_last4, ifsc').eq('employee_id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export type EmployeePrivate = Awaited<ReturnType<typeof employeePrivate>>;

export async function employeePay(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employee_pay').select('id, starts_on, basic, hra, other_allowance, pf_member, pf_above_ceiling, esi_member, professional_tax, tds').eq('employee_id', id).order('starts_on', { ascending: false });
  if (error) throw error;
  return data;
}
export type PayRow = Awaited<ReturnType<typeof employeePay>>[number];

/** What the pages say about the app login: the connected user, or an invitation that is still open. */
export async function employeeLogin(orgId: string, e: Pick<EmployeeRow, 'id' | 'member_id'>) {
  const supabase = await supabaseServer();
  const [people, taken, open] = await Promise.all([
    colleagues(orgId), supabase.from('employees').select('member_id').eq('organization_id', orgId).not('member_id', 'is', null),
    supabase.from('invitations').select('email, expires_at').eq('organization_id', orgId).eq('employee_id', e.id).is('accepted_at', null).is('cancelled_at', null).order('created_at', { ascending: false }).limit(1),
  ]);
  if (taken.error) throw taken.error;
  if (open.error) throw open.error;
  const used = new Set(taken.data.map((x) => x.member_id));
  return {
    current: people.find((p) => p.memberId === e.member_id)?.name ?? null,
    free: people.filter((p) => p.active && !used.has(p.memberId)).map((p) => ({ value: p.memberId, label: p.name })), invited: open.data[0]?.email ?? null,
  };
}
export type EmployeeLogin = Awaited<ReturnType<typeof employeeLogin>>;

/** Which needed papers are missing, for each employee that has gaps. */
export async function missingPapers(orgId: string): Promise<Map<string, string[]>> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('missing_papers', { p_org: orgId });
  if (error) throw error;
  return new Map(data.map((r) => [r.employee_id, r.missing]));
}

/** The staff record of the signed-in person, if their login is connected to one. */
export const myEmployee = cache(async (me: Membership) => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('employees').select(COLUMNS).eq('organization_id', me.organization.id).eq('member_id', me.memberId).not('code', 'is', null).maybeSingle();
  if (error) throw error;
  return data as EmployeeRow | null;
});
