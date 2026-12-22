import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

/** Lists are short, so pages load them whole. Switched-off rows are included, because old entries still use them. */
export async function categories(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('finance_categories').select('id, kind, label, tally_ledger, tally_group, travel, active').eq('organization_id', orgId).order('kind').order('sort').order('label');
  if (error) throw error;
  return data;
}
export type Category = Awaited<ReturnType<typeof categories>>[number];

export async function paymentSources(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('payment_sources').select('id, label, tally_ledger, tally_group, voucher_type, active').eq('organization_id', orgId).order('sort').order('label');
  if (error) throw error;
  return data;
}
export type PaymentSource = Awaited<ReturnType<typeof paymentSources>>[number];

export async function financeSettings(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('finance_settings').select('claim_supervisor_id, claim_admin_above, bill_needed_above, unusual_above, tally_company, voucher_prefix, opening_balance').eq('organization_id', orgId).single();
  if (error) throw error;
  return data;
}
export type FinanceSettings = Awaited<ReturnType<typeof financeSettings>>;
