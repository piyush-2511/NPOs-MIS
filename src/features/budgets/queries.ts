import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';
import { everyRow } from '@/lib/supabase/every-row';

export type Money = { received: number; spent: number; unpaid: number };

/** Approved money of every program, by program. */
export async function programMoney(orgId: string): Promise<Map<string, Money>> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('program_money', { p_org: orgId });
  if (error) throw error;
  return new Map(data.map((m) => [m.program_id, { received: m.received, spent: m.spent, unpaid: m.unpaid_claims }]));
}

export async function programHeads(programId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('program_heads', { p_program: programId });
  if (error) throw error;
  // The generated types cannot know that a category without a budget has no head.
  return data.map((h) => ({ ...h, head_id: h.head_id as string | null }));
}
export type Head = Awaited<ReturnType<typeof programHeads>>[number];

export async function programExpenses(orgId: string, programId: string) {
  const supabase = await supabaseServer();
  return everyRow((from, to) => supabase
    .from('finance_entries').select('id, entry_date, party, narration, amount, voucher_no, category:finance_categories(label)')
    .eq('organization_id', orgId).eq('program_id', programId).eq('kind', 'expense').in('status', ['approved', 'exported'])
    .order('entry_date').order('id').range(from, to));
}
export type ProgramExpense = Awaited<ReturnType<typeof programExpenses>>[number];
