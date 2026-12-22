import 'server-only';
import { programNames } from '@/features/program-list/queries';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { nameOfUser } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, donor_id, donated_on, currency, amount, exchange_rate, amount_inr, method_id, instrument_date, reference, bank_details, plan_id, purpose_id, category_id, source_id, program_id, account_id, tax_benefit, is_foreign, status_id, remarks, created_by, created_at' as const;
export const DONATION_FILTERS = ['status_id', 'method_id', 'plan_id', 'purpose_id', 'category_id', 'program_id', 'donor', 'foreign', 'on'];
export const DONATION_SORTS = ['donated_on', 'amount_inr'];

export async function donationChoices(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const [lists, programs, accounts] = await Promise.all([
    listValues(orgId, ['payment_method', 'donation_status', 'donation_plan', 'donation_purpose', 'donation_category', 'donor_source', 'donor_tax_status'], locale), programNames(orgId), supabase.rpc('donation_accounts', { p_org: orgId }),
  ]);
  if (accounts.error) throw accounts.error;
  return { lists, programs, accounts: accounts.data };
}
export type DonationChoices = Awaited<ReturnType<typeof donationChoices>>;

export async function listDonations(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('donations').select(`${COLUMNS}, donor:donors!inner(name, file_no, phone), receipts:donation_receipts(id, number, cancelled_at)`, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('donor.name', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  for (const key of ['status_id', 'method_id', 'plan_id', 'purpose_id', 'category_id', 'program_id'] as const) if (f(key)) query = query.eq(key, f(key)!);
  if (f('donor')) query = query.eq('donor_id', f('donor')!);
  if (f('foreign')) query = query.eq('is_foreign', f('foreign') === '1');
  if (q.ranges.on?.from) query = query.gte('donated_on', q.ranges.on.from);
  if (q.ranges.on?.to) query = query.lte('donated_on', q.ranges.on.to);
  const sort = q.sort ?? { key: 'donated_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('created_at', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type DonationRow = Awaited<ReturnType<typeof listDonations>>['rows'][number];

const RECEIPT = 'id, number, series, issued_on, amount, tax_benefit, tax_reason, sent_at, sent_to, cancelled_at, cancel_reason' as const;
export async function receiptsOf(kind: 'donation' | 'in_kind', id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donation_receipts').select(RECEIPT).eq(kind === 'donation' ? 'donation_id' : 'in_kind_id', id).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
export type ReceiptRow = Awaited<ReturnType<typeof receiptsOf>>[number];

const UUID = /^[0-9a-f-]{36}$/i;
export async function getDonation(orgId: string, id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donations').select(`${COLUMNS}, donor:donors(id, name, file_no, email, phone, tax_status_id)`).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export type Donation = NonNullable<Awaited<ReturnType<typeof getDonation>>>;

/** What happened to a donation: its status changes, its receipts, and why a receipt would have no tax benefit. */
export async function donationStory(orgId: string, id: string, seeFinance: boolean) {
  const supabase = await supabaseServer();
  const [changes, receipts, tax, entry, who] = await Promise.all([
    supabase.from('donation_status_changes').select('id, from_status_id, to_status_id, changed_on, reason, created_by').eq('donation_id', id).order('created_at', { ascending: false }),
    receiptsOf('donation', id), supabase.rpc('donation_tax_check', { p_donation: id }),
    seeFinance ? supabase.from('finance_entries').select('id, status').eq('organization_id', orgId).eq('origin', 'donation').eq('origin_id', id).maybeSingle() : null,
    nameOfUser(orgId),
  ]);
  if (changes.error) throw changes.error;
  if (tax.error) throw tax.error;
  if (entry?.error) throw entry.error;
  return { changes: changes.data.map((c) => ({ ...c, by: who(c.created_by) })), receipts, taxReason: (tax.data as string | null) ?? null, entry: entry?.data ?? null, who };
}

/** The money of one donor, for the donor file. */
export async function donationsOf(donorId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donations').select(`${COLUMNS}, receipts:donation_receipts(id, number, cancelled_at)`).eq('donor_id', donorId).order('donated_on', { ascending: false }).limit(500);
  if (error) throw error;
  return data;
}

export async function fundSettings(orgId: string) {
  const supabase = await supabaseServer();
  const [settings, categories, accounts] = await Promise.all([
    supabase.from('fundraising_settings').select('general_category_id, grant_category_id, corpus_category_id, bank_source_id, cash_source_id, foreign_source_id, cash_limit, tax_note, tax_note_hi, thanks_note, thanks_note_hi, signatory_name, signatory_title').eq('organization_id', orgId).single(),
    supabase.rpc('donation_finance_categories', { p_org: orgId }), supabase.rpc('donation_accounts', { p_org: orgId }),
  ]);
  for (const r of [settings, categories, accounts]) if (r.error) throw r.error;
  return { settings: settings.data!, categories: categories.data!, accounts: accounts.data! };
}
export type FundSettings = Awaited<ReturnType<typeof fundSettings>>;
