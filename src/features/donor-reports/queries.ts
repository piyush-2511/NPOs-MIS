import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

export type SummaryRow = { part: string; key: string | null; amount: number; month_amount: number; n: number };
export async function donationSummary(orgId: string, from: string, to: string): Promise<SummaryRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('donation_summary', { p_org: orgId, p_from: from, p_to: to });
  if (error) throw error;
  return data.map((r) => ({ part: r.part, key: r.key, amount: Number(r.amount), month_amount: Number(r.month_amount), n: Number(r.n) }));
}

/** The first month of the NGO's financial year, set under Admin, Organisation. */
export async function yearStartMonth(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_details').select('financial_year_start_month').eq('organization_id', orgId).single();
  if (error) throw error;
  return data.financial_year_start_month;
}
