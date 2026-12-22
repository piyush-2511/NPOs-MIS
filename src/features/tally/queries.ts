import 'server-only';
import { financeSettings } from '@/features/finance-setup/queries';
import { sumMoney } from '@/lib/finance/money';
import { ledgerClashes } from '@/lib/finance/tally';
import type { Membership } from '@/lib/org/active-org';
import { nameOfUser } from '@/lib/org/colleagues';
import { everyRow } from '@/lib/supabase/every-row';
import { supabaseServer } from '@/lib/supabase/server';

/** What would go to Tally now: every approved entry between two dates. */
export async function tallyPreview(orgId: string, p: { from: string; to: string }) {
  const supabase = await supabaseServer();
  const [entries, waiting, settings] = await Promise.all([
    everyRow((from, to) => supabase
      .from('finance_entries').select('id, kind, entry_date, amount, party, origin, file_id, category:finance_categories(tally_ledger, tally_group), source:payment_sources(tally_ledger, tally_group, voucher_type)')
      .eq('organization_id', orgId).eq('status', 'approved').gte('entry_date', p.from).lte('entry_date', p.to).order('entry_date').order('created_at').order('id').range(from, to)),
    supabase.from('finance_entries').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', 'pending').gte('entry_date', p.from).lte('entry_date', p.to),
    financeSettings(orgId),
  ]);
  if (waiting.error) throw waiting.error;
  const rows = entries.map((e) => ({
    id: e.id, date: e.entry_date, amount: e.amount, party: e.party, ledger: e.category!.tally_ledger, account: e.source!.tally_ledger,
    type: e.source!.voucher_type === 'journal' ? 'Journal' : e.kind === 'income' ? 'Receipt' : 'Payment',
  }));
  const sum = (kind: string) => sumMoney(entries.filter((e) => e.kind === kind).map((e) => e.amount));
  return {
    rows, income: sum('income'), expense: sum('expense'), waiting: waiting.count ?? 0,
    noBill: entries.filter((e) => e.kind === 'expense' && e.origin === 'typed' && !e.file_id && e.amount > settings.bill_needed_above).length,
    clashes: ledgerClashes(entries.map((e) => ({ voucher: { ledger: e.category!.tally_ledger, group: e.category!.tally_group, source_ledger: e.source!.tally_ledger, source_group: e.source!.tally_group } }))),
    company: settings.tally_company,
  };
}
export type PreviewRow = Awaited<ReturnType<typeof tallyPreview>>['rows'][number];

export async function tallyExports(me: Membership) {
  const supabase = await supabaseServer();
  const [{ data, error }, who] = await Promise.all([
    supabase.from('tally_exports').select('id, from_date, to_date, entry_count, income, expense, created_at, created_by, unlocked_at, unlocked_by, unlock_reason')
      .eq('organization_id', me.organization.id).order('created_at', { ascending: false }).limit(100),
    nameOfUser(me.organization.id),
  ]);
  if (error) throw error;
  return data.map((x) => ({ ...x, by: who(x.created_by), unlockedBy: who(x.unlocked_by) }));
}
export type TallyExport = Awaited<ReturnType<typeof tallyExports>>[number];
