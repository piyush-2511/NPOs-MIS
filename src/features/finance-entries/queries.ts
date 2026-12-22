import 'server-only';
import { programNames } from '@/features/program-list/queries';
import { categories, paymentSources } from '@/features/finance-setup/queries';
import type { Membership } from '@/lib/org/active-org';
import { nameOfUser } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import { parseListQuery, type ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, kind, entry_date, party, amount, narration, status, origin, origin_id, file_id, voucher_no, review_note, reviewed_by, reviewed_at, created_by, category_id, source_id, program_id, category:finance_categories(label), source:payment_sources(label), program:programs(name)' as const;

export const readEntryQuery = (sp: Record<string, string | string[] | undefined> | URLSearchParams) =>
  parseListQuery(sp, { filters: ['kind', 'category_id', 'status', 'program_id', 'source_id', 'date'], sorts: ['entry_date', 'amount', 'party'] });

async function filtered(orgId: string, q: ListQuery, count: boolean) {
  const supabase = await supabaseServer();
  let query = supabase.from('finance_entries').select(COLUMNS, count ? { count: 'exact' } : undefined).eq('organization_id', orgId);
  for (const key of ['kind', 'category_id', 'status', 'program_id', 'source_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]);
  if (q.q) query = query.ilike('party', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  if (q.ranges.date?.from) query = query.gte('entry_date', q.ranges.date.from);
  if (q.ranges.date?.to) query = query.lte('entry_date', q.ranges.date.to);
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('entry_date', { ascending: false });
  // Supabase builders run when awaited, so the builder travels inside an object.
  return { query: query.order('created_at', { ascending: false }).order('id') };
}

export async function listEntries(me: Membership, q: ListQuery) {
  const from = (q.page - 1) * q.size;
  const { data, error, count } = await (await filtered(me.organization.id, q, true)).query.range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type EntryRow = Awaited<ReturnType<typeof listEntries>>['rows'][number];

/** Everything that matches, for a download. At most 10,000 rows. */
export async function allEntries(orgId: string, q: ListQuery): Promise<EntryRow[]> {
  const rows: EntryRow[] = [];
  for (let from = 0; from < 10_000; from += 1000) {
    const { data, error } = await (await filtered(orgId, q, false)).query.range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}

export type EntryChecks = { duplicate: boolean; no_bill: boolean; unusual: boolean };
async function checksOf(orgId: string, ids: string[]): Promise<Map<string, EntryChecks>> {
  if (!ids.length) return new Map();
  const { data, error } = await (await supabaseServer()).rpc('entry_checks', { p_org: orgId, p_ids: ids });
  if (error) throw error;
  return new Map(data.map(({ id, ...c }) => [id, c]));
}

/** One entry with the names behind it, or null. */
export async function getEntry(me: Membership, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const { data, error } = await supabase.from('finance_entries').select(COLUMNS).eq('organization_id', org).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [who, checks, bill] = await Promise.all([
    nameOfUser(org), checksOf(org, data.status === 'pending' ? [id] : []),
    data.origin === 'claim' ? supabase.from('expense_claim_bills').select('claim:expense_claims(id, number)').eq('id', data.origin_id!).maybeSingle() : null,
  ]);
  return { ...data, recordedBy: who(data.created_by), reviewedBy: who(data.reviewed_by), checks: checks.get(id) ?? null, claim: bill?.data?.claim ?? null };
}
export type EntryDetail = NonNullable<Awaited<ReturnType<typeof getEntry>>>;

/** What waits for review, oldest first, with the things to look at. */
export async function reviewQueue(me: Membership) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const { data, error, count } = await supabase
    .from('finance_entries').select(COLUMNS, { count: 'exact' }).eq('organization_id', org).eq('status', 'pending').order('entry_date').order('created_at').limit(100);
  if (error) throw error;
  const checks = await checksOf(org, data.map((e) => e.id));
  return { rows: data.map((e) => ({ ...e, checks: checks.get(e.id) ?? { duplicate: false, no_bill: false, unusual: false } })), total: count ?? 0 };
}
export type ReviewRow = Awaited<ReturnType<typeof reviewQueue>>['rows'][number];

/** The choices in the entry form and in the search box. */
export async function entryChoices(orgId: string) {
  const [cats, sources, programs] = await Promise.all([categories(orgId), paymentSources(orgId), programNames(orgId)]);
  return {
    categories: cats.map((c) => ({ id: c.id, name: c.label, kind: c.kind, active: c.active })),
    sources: sources.map((s) => ({ id: s.id, name: s.label, active: s.active })),
    programs,
  };
}
export type EntryChoices = Awaited<ReturnType<typeof entryChoices>>;
