import 'server-only';
import { categories } from '@/features/finance-setup/queries';
import { programNames } from '@/features/program-list/queries';
import { getPermissions } from '@/lib/authz/can';
import { sumMoney } from '@/lib/finance/money';
import type { Membership } from '@/lib/org/active-org';
import { listValues } from '@/lib/org/lists';
import { colleagues, nameOfUser } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';
import { claimRights } from './rights';

const LIST = 'id, number, submitted_on, purpose, status, person_id, bills:expense_claim_bills(amount)' as const;

export async function claimRules(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('claim_rules', { p_org: orgId }).single();
  if (error) throw error;
  return data;
}

/** `scope`: the person's own claims, those that wait for them as the claim supervisor, or every claim (Finance). */
export async function listClaims(me: Membership, q: ListQuery, scope: 'mine' | 'supervise' | 'all') {
  const supabase = await supabaseServer();
  let query = supabase.from('expense_claims').select(LIST, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (scope === 'mine') query = query.eq('person_id', me.memberId);
  if (scope === 'supervise') query = query.eq('status', 'supervisor').neq('person_id', me.memberId);
  if (scope === 'all') {
    for (const key of ['status', 'person_id', 'program_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]);
    if (q.q) query = query.ilike('number', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  }
  const from = (q.page - 1) * q.size;
  const [list, people] = await Promise.all([
    query.order('submitted_on', { ascending: scope === 'supervise' }).order('number', { ascending: scope === 'supervise' }).range(from, from + q.size - 1),
    colleagues(me.organization.id),
  ]);
  if (list.error) throw list.error;
  const names = new Map(people.map((p) => [p.memberId, p.name]));
  return {
    total: list.count ?? 0,
    rows: list.data.map(({ bills, ...c }) => ({ ...c, person: names.get(c.person_id) ?? '—', bills: bills.length, amount: sumMoney(bills.map((b) => b.amount)) })),
  };
}
export type ClaimRow = Awaited<ReturnType<typeof listClaims>>['rows'][number];

export async function claimCounts(orgId: string): Promise<Record<string, number>> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('claim_counts', { p_org: orgId });
  if (error) throw error;
  return Object.fromEntries(data.map((c) => [c.status, Number(c.claims)]));
}

export async function peopleToPay(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('people_to_pay', { p_org: orgId });
  if (error) throw error;
  return data;
}
export type PersonToPay = Awaited<ReturnType<typeof peopleToPay>>[number];

/** The unpaid, approved bills of one person. */
export async function billsToPay(orgId: string, personId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(personId)) return [];
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('expense_claim_bills').select('id, bill_date, paid_to, amount, file_id, category:finance_categories(label), claim:expense_claims!inner(id, number, person_id, status, submitted_on)')
    .eq('organization_id', orgId).is('paid_on', null).eq('claim.person_id', personId).eq('claim.status', 'payment').order('bill_date').limit(200);
  if (error) throw error;
  return data;
}
export type BillToPay = Awaited<ReturnType<typeof billsToPay>>[number];

/** What the claim form needs. Everyone who may claim can read these. */
export async function claimChoices(orgId: string, locale: string) {
  const [cats, programs, lists, rules] = await Promise.all([categories(orgId), programNames(orgId), listValues(orgId, ['claim_travel'], locale), claimRules(orgId)]);
  return {
    categories: cats.filter((c) => c.kind === 'expense').map((c) => ({ id: c.id, name: c.label, travel: c.travel, active: c.active })),
    programs, travelModes: lists.claim_travel, billAbove: rules.bill_above,
  };
}
export type ClaimChoices = Awaited<ReturnType<typeof claimChoices>>;

/** One claim with its names, its story, and what this person may do with it. */
export async function getClaim(me: Membership, id: string, locale: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const { data, error } = await supabase
    .from('expense_claims')
    .select(`id, number, submitted_on, purpose, remarks, status, person_id, program_id,
      bills:expense_claim_bills(id, position, category_id, bill_date, paid_to, amount, file_id, travel_from, travel_to, travel_mode_id, distance_km, note, paid_on, reference, source:payment_sources(label)),
      steps:expense_claim_steps(id, step, note, amount, by_user, at)`)
    .eq('organization_id', org).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [choices, rules, people, who, permissions] = await Promise.all([claimChoices(org, locale), claimRules(org), colleagues(org), nameOfUser(org), getPermissions(org)]);
  const label = (list: { id: string; name?: string; label?: string }[], x: string | null) => { const v = list.find((i) => i.id === x); return v?.name ?? v?.label ?? null; };
  const bills = data.bills.sort((a, b) => a.position - b.position).map((b) => ({ ...b, category: label(choices.categories, b.category_id) ?? '—', travelMode: label(choices.travelModes, b.travel_mode_id), source: b.source?.label ?? null }));
  return {
    ...data, bills, rules,
    total: sumMoney(bills.map((b) => b.amount)),
    person: people.find((p) => p.memberId === data.person_id)?.name ?? '—',
    program: label(choices.programs, data.program_id),
    steps: data.steps.sort((a, b) => a.id - b.id).map((s) => ({ ...s, by: who(s.by_user) })),
    can: claimRights({
      status: data.status, mine: data.person_id === me.memberId, partPaid: bills.some((b) => b.paid_on),
      fullAccess: me.role.fullAccess, supervisor: rules.i_supervise, permissions,
    }),
  };
}
export type ClaimDetail = NonNullable<Awaited<ReturnType<typeof getClaim>>>;
export type ClaimBill = ClaimDetail['bills'][number];
