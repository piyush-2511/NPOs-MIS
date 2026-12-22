import 'server-only';
import { sumMoney } from '@/lib/finance/money';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';

/** What a line keeps about the person at the time of the payroll. */
export type PayFacts = {
  name: string; code: string; designation: string | null; department: string | null; branch: string | null; joined_on: string; pay_basis: string;
  bank: string | null; account_last4: string | null; pan_last4: string | null; uan: string | null; esi_number: string | null; org: string;
};
const RUN = 'id, month, status, prepared_by, prepared_at, approved_by, approved_at, paid_on, paid_by, source_id, reference, reopen_reason' as const;
const LINE = 'id, organization_id, employee_id, month, facts, days, unpaid_days, basic, hra, other_allowance, gross, addition, deduction, adjust_note, pf_wages, pf, pf_employer, esi_wages, esi, esi_employer, professional_tax, tds, net, sent_at' as const;

/** The last three years of payrolls, with their totals. */
export async function listRuns(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('payroll_runs').select(`${RUN}, payroll_lines(gross, net)`).eq('organization_id', orgId).order('month', { ascending: false }).limit(36);
  if (error) throw error;
  return data.map(({ payroll_lines: l, ...r }) => ({ ...r, people: l.length, gross: sumMoney(l.map((x) => x.gross)), net: sumMoney(l.map((x) => x.net!)) }));
}
export type RunRow = Awaited<ReturnType<typeof listRuns>>[number];

export async function getRun(orgId: string, month: string) {
  const supabase = await supabaseServer();
  const { data: run, error } = await supabase.from('payroll_runs').select(RUN).eq('organization_id', orgId).eq('month', `${month}-01`).maybeSingle();
  if (error) throw error;
  if (!run) return null;
  const lines = await allRows(supabase.from('payroll_lines').select(LINE).eq('run_id', run.id).order('employee_id'));
  return { run, lines: lines.map((l) => ({ ...l, net: l.net!, facts: l.facts as unknown as PayFacts })).sort((a, b) => a.facts.name.localeCompare(b.facts.name)) };
}
export type PayrollRun = NonNullable<Awaited<ReturnType<typeof getRun>>>;
export type PayLine = PayrollRun['lines'][number];

export async function payrollGaps(orgId: string, month: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('payroll_gaps', { p_org: orgId, p_month: `${month}-01` });
  if (error) throw error;
  return data;
}
export async function payrollAccounts(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('payroll_accounts', { p_org: orgId });
  if (error) throw error;
  return data;
}
export async function salaryCategories(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('salary_categories', { p_org: orgId });
  if (error) throw error;
  return data;
}
export async function payrollRates(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('payroll_rates').select('id, starts_on, pf_employee, pf_employer, pf_ceiling, esi_employee, esi_employer, esi_limit, other_counts, excluded_max').eq('organization_id', orgId).order('starts_on', { ascending: false });
  if (error) throw error;
  return data;
}
export type RateRow = Awaited<ReturnType<typeof payrollRates>>[number];

/** The payslips of one employee, newest first. The database shows people their own only once they are paid. */
export async function payslipsOf(employeeId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('payroll_lines').select('id, month, gross, net').eq('employee_id', employeeId).order('month', { ascending: false }).limit(60);
  if (error) throw error;
  return data;
}
