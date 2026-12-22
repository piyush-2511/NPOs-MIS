import 'server-only';
import { yearStart } from '@/lib/finance/year';
import { todayInIndia } from '@/lib/i18n/format';
import { supabaseServer } from '@/lib/supabase/server';

/** Today, and the first day of the NGO's financial year. */
export async function thisYear(orgId: string): Promise<{ start: string; today: string }> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_details').select('financial_year_start_month').eq('organization_id', orgId).single();
  if (error) throw error;
  const today = todayInIndia();
  return { start: yearStart(today, data.financial_year_start_month), today };
}

/** From and To of a report: what is in the address, or the financial year until today. */
export function readPeriod(sp: Record<string, string | string[] | undefined>, year: { start: string; today: string }) {
  const day = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
  const from = day(sp.from) ?? year.start;
  const to = day(sp.to) ?? year.today;
  return from <= to ? { from, to } : { from: to, to: from };
}
