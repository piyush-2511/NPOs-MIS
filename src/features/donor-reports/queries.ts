import 'server-only';
import { sumMoney } from '@/lib/finance/money';
import { supabaseServer } from '@/lib/supabase/server';

export type SummaryRow = { part: string; key: string | null; amount: number; month_amount: number; n: number };
export async function donationSummary(orgId: string, from: string, to: string): Promise<SummaryRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('donation_summary', { p_org: orgId, p_from: from, p_to: to });
  if (error) throw error;
  return data.map((r) => ({ part: r.part, key: r.key, amount: Number(r.amount), month_amount: Number(r.month_amount), n: Number(r.n) }));
}

/** The money that was received in the rows of donationSummary, and from how many gifts and donors. */
export function receivedOf(rows: SummaryRow[]) {
  const methods = rows.filter((r) => r.part === 'method');
  return { amount: sumMoney(methods.map((r) => r.amount)), month: sumMoney(methods.map((r) => r.month_amount)), gifts: methods.reduce((s, r) => s + r.n, 0), donors: rows.find((r) => r.part === 'donors')?.n ?? 0 };
}

/** The first month of the NGO's financial year, set under Admin, Organisation. */
export async function yearStartMonth(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_details').select('financial_year_start_month').eq('organization_id', orgId).single();
  if (error) throw error;
  return data.financial_year_start_month;
}
