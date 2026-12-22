import 'server-only';
import { cache } from 'react';
import { programMoney } from '@/features/budgets/queries';
import { groupReport, monthReport } from '@/features/finance-reports/queries';
import { supabaseServer } from '@/lib/supabase/server';
import { todayInIndia } from '@/lib/i18n/format';

/** Kept for the length of one request, because Home shows parts of it in two boxes. */
export const financeDashboard = cache(async (orgId: string) => {
  const supabase = await supabaseServer();
  const summary = await supabase.rpc('finance_summary', { p_org: orgId }).single();
  if (summary.error) throw summary.error;
  const year = { from: summary.data.year_start, to: todayInIndia() };
  const [months, spending, programs, money] = await Promise.all([
    monthReport(orgId, year), groupReport(orgId, 'category', year, false),
    supabase.from('programs').select('id, name, sanctioned_amount, status:lookup_values!programs_organization_id_status_id_fkey(behaviour)').eq('organization_id', orgId).gt('sanctioned_amount', 0).order('starts_on', { ascending: false }).limit(50),
    programMoney(orgId),
  ]);
  if (programs.error) throw programs.error;
  return {
    ...summary.data, months,
    top: spending.filter((c) => c.expense > 0).sort((a, b) => b.expense - a.expense).slice(0, 6),
    budgets: programs.data.filter((p) => p.status?.behaviour !== 'closed').slice(0, 6).map((p) => ({ id: p.id, name: p.name, budget: p.sanctioned_amount, spent: money.get(p.id)?.spent ?? 0 })),
  };
});
