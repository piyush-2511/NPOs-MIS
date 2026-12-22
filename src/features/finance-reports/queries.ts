import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';
import { everyRow } from '@/lib/supabase/every-row';

type Period = { from: string; to: string };

/** Income and expense, one row for each category, program, party, account or person. */
export async function groupReport(orgId: string, group: string, p: Period, pending: boolean) {
  const supabase = await supabaseServer();
  const rows = await everyRow((from, to) => supabase.rpc('finance_report', { p_org: orgId, p_group: group, p_from: p.from, p_to: p.to, p_pending: pending }).range(from, to));
  // Entries without a program have no name here.
  return rows.map((r) => ({ ...r, label: r.label as string | null }));
}
export type GroupRow = Awaited<ReturnType<typeof groupReport>>[number];

export async function monthReport(orgId: string, p: Period, pending = false) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('finance_months', { p_org: orgId, p_from: p.from, p_to: p.to, p_pending: pending });
  if (error) throw error;
  return data;
}

export async function payoutReport(orgId: string, p: Period) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('payouts', { p_org: orgId, p_from: p.from, p_to: p.to });
  if (error) throw error;
  return data;
}
export type Payout = Awaited<ReturnType<typeof payoutReport>>[number];

/** The bills that were paid back to one person. */
export async function paidBills(orgId: string, personId: string, p: Period) {
  const supabase = await supabaseServer();
  return everyRow((from, to) => supabase
    .from('expense_claim_bills').select('id, bill_date, paid_to, amount, paid_on, reference, category:finance_categories(label), source:payment_sources(label), claim:expense_claims!inner(number, person_id)')
    .eq('organization_id', orgId).eq('claim.person_id', personId).gte('paid_on', p.from).lte('paid_on', p.to).order('paid_on').order('id').range(from, to));
}
