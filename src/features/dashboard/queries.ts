import 'server-only';
import { donationSummary, receivedOf } from '@/features/donor-reports/queries';
import { monthReport } from '@/features/finance-reports/queries';
import { overviewNumbers } from '@/features/program-dashboards/queries';
import { sumMoney } from '@/lib/finance/money';
import { supabaseServer } from '@/lib/supabase/server';

async function workNumbers(orgId: string, from: string, to: string) {
  const { data, error } = await (await supabaseServer()).rpc('work_numbers', { p_org: orgId, p_from: from, p_to: to });
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.key, Number(r.n)])) as Record<string, number>;
}

/** The work of a period in every module. Money and program numbers come from the reports of those modules, so they are always the same. */
export async function dashboardNumbers(orgId: string, from: string, to: string, open: Set<string>) {
  const [program, other, months, gifts] = await Promise.all([
    overviewNumbers(orgId, from, to), workNumbers(orgId, from, to),
    open.has('/finance/reports') ? monthReport(orgId, { from, to }) : null, open.has('/fundraising/summary') ? donationSummary(orgId, from, to) : null,
  ]);
  return {
    counts: { ...program, ...other } as Record<string, number>,
    money: { income: sumMoney((months ?? []).map((m) => m.income)), spending: sumMoney((months ?? []).map((m) => m.expense)), received: gifts ? receivedOf(gifts).amount : 0 } as Record<string, number>,
  };
}
