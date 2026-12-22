import 'server-only';
import { cache } from 'react';
import { programNames } from '@/features/program-list/queries';
import type { Membership } from '@/lib/org/active-org';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type ServiceItem = {
  id: string; code: string; name: string; type_id: string; department_id: string; group_type: 'individual' | 'group' | 'both'; external: boolean;
  charges: number; cost: number; effort: string | null; description: string | null; outcome: string | null; active: boolean;
};
export type Provider = {
  id: string; code: string; name: string; type_id: string | null; member_id: string | null; availability: 'full_time' | 'part_time' | 'on_call' | null;
  weekdays: number[]; email: string | null; mobile: string | null; phone: string | null; address: string | null; active: boolean;
};

const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

/** The names and choices every services page needs. Loaded once per request. */
export const serviceChoices = cache(async (me: Membership, locale: string) => {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [services, providers, departments, branches, batches, programs, lists, people] = await Promise.all([
    supabase.from('services').select('id, code, name, type_id, department_id, group_type, external, charges, cost, effort, description, outcome, active').eq('organization_id', org).order('name'),
    supabase.from('service_providers').select('id, code, name, type_id, member_id, availability, weekdays, email, mobile, phone, address, active').eq('organization_id', org).order('name'),
    supabase.from('departments').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('batches').select('id, name, branch_id, closed_on').eq('organization_id', org).order('name'),
    programNames(org),
    listValues(org, ['service_type', 'session_type', 'session_status', 'provider_type'], locale),
    colleagues(org),
  ]);
  for (const r of [services, providers, departments, branches, batches]) if (r.error) throw r.error;
  return {
    services: services.data as ServiceItem[], providers: providers.data as Provider[], departments: departments.data!, branches: branches.data!,
    batches: batches.data!.map((b) => ({ id: b.id, name: b.name, branch_id: b.branch_id, active: !b.closed_on })), programs, lists, people,
  };
});
export type ServiceChoices = Awaited<ReturnType<typeof serviceChoices>>;

export async function listCatalogue(orgId: string, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('services').select('id, code, name, type_id, department_id, group_type, external, charges, cost, effort, description, outcome, active', { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) query = query.or(`name.ilike.${like(q.q)},code.ilike.${like(q.q)}`);
  if (f('type_id')) query = query.eq('type_id', f('type_id')!);
  if (f('department_id')) query = query.eq('department_id', f('department_id')!);
  if (f('active')) query = query.eq('active', f('active') === '1');
  const sort = q.sort ?? { key: 'name', dir: 'asc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as ServiceItem[], total: count ?? 0 };
}

export async function listProviders(orgId: string, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('service_providers').select('id, code, name, type_id, member_id, availability, weekdays, email, mobile, phone, address, active', { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) query = query.or(`name.ilike.${like(q.q)},code.ilike.${like(q.q)}`);
  if (f('type_id')) query = query.eq('type_id', f('type_id')!);
  if (f('active')) query = query.eq('active', f('active') === '1');
  const sort = q.sort ?? { key: 'name', dir: 'asc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as Provider[], total: count ?? 0 };
}

/** Ids of the beneficiaries and batches whose name matches, for "Search by name" on the work lists. */
async function whoMatches(orgId: string, text: string) {
  const supabase = await supabaseServer();
  const [b, x] = await Promise.all([
    supabase.from('beneficiaries').select('id').eq('organization_id', orgId).ilike('name', like(text)).limit(500),
    supabase.from('batches').select('id').eq('organization_id', orgId).ilike('name', like(text)).limit(200),
  ]);
  if (b.error) throw b.error;
  if (x.error) throw x.error;
  return { beneficiaries: b.data.map((r) => r.id), batches: x.data.map((r) => r.id) };
}

type Builder = { or: (s: string) => Builder; in: (c: string, v: string[]) => Builder; eq: (c: string, v: string) => Builder; not: (c: string, o: string, v: null) => Builder; is: (c: string, v: null) => Builder };

/**
 * The filters the scheduled, availed and session lists share. Name searches are looked up first; the result is a plain
 * function that adds the filters, because a query must not be awaited before it is complete (awaiting runs it).
 */
async function workFilter(orgId: string, q: ListQuery) {
  const f = (k: string) => q.filters[k]?.[0];
  const none = '00000000-0000-0000-0000-000000000000';
  let search: ((b: Builder) => Builder) | null = null;
  if (q.q) {
    const by = f('by') ?? 'name';
    if (by === 'service' || by === 'provider') {
      const ids = by === 'service' ? await serviceIds(orgId, q.q) : await providerIds(orgId, q.q);
      search = (b) => b.in(`${by}_id`, ids.length ? ids : [none]);
    } else {
      const who = await whoMatches(orgId, q.q);
      const parts = [
        who.beneficiaries.length && `beneficiary_id.in.(${who.beneficiaries.join(',')})`,
        who.batches.length && `batch_id.in.(${who.batches.join(',')})`,
      ].filter(Boolean);
      search = (b) => (parts.length ? b.or(parts.join(',')) : b.eq('id', none));
    }
  }
  return <T>(query: T): T => {
    let b = query as unknown as Builder;
    if (search) b = search(b);
    for (const key of ['branch_id', 'department_id', 'service_id', 'provider_id', 'program_id', 'beneficiary_id', 'batch_id', 'type_id', 'status_id']) if (f(key)) b = b.eq(key, f(key)!);
    if (f('for') === 'batch') b = b.not('batch_id', 'is', null);
    if (f('for') === 'beneficiary') b = b.not('beneficiary_id', 'is', null);
    return b as unknown as T;
  };
}
async function serviceIds(orgId: string, text: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('services').select('id').eq('organization_id', orgId).ilike('name', like(text)).limit(200);
  if (error) throw error;
  return data.map((r) => r.id);
}
async function providerIds(orgId: string, text: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('service_providers').select('id').eq('organization_id', orgId).ilike('name', like(text)).limit(200);
  if (error) throw error;
  return data.map((r) => r.id);
}

const WHO = 'beneficiary:beneficiaries(id, name, file_no), batch:batches(id, name)';
export type Who = { beneficiary: { id: string; name: string; file_no: string } | null; batch: { id: string; name: string } | null };

export type ScheduleRow = Who & {
  id: string; beneficiary_id: string | null; batch_id: string | null; service_id: string; provider_id: string | null; branch_id: string; department_id: string | null; program_id: string | null;
  scheduled_on: string; ends_on: string | null; status: 'scheduled' | 'availed' | 'cancelled'; cancel_reason: string | null; charges: number; cost: number; contribution: number;
  external: boolean; effort: string | null; recommendation: string | null; remarks: string | null;
};
const SCHEDULE = `id, beneficiary_id, batch_id, service_id, provider_id, branch_id, department_id, program_id, scheduled_on, ends_on, status, cancel_reason, charges, cost, contribution, external, effort, recommendation, remarks, ${WHO}`;

export async function listSchedules(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('service_schedules').select(SCHEDULE, { count: 'exact' }).eq('organization_id', me.organization.id);
  query = f('cancelled') === '1' ? query.eq('status', 'cancelled') : query.eq('status', 'scheduled');
  query = (await workFilter(me.organization.id, q))(query);
  const r = q.ranges.on;
  if (r?.from) query = query.gte('scheduled_on', r.from);
  if (r?.to) query = query.lte('scheduled_on', r.to);
  const sort = q.sort ?? { key: 'scheduled_on', dir: 'asc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('created_at').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as ScheduleRow[], total: count ?? 0 };
}

export async function getSchedule(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('service_schedules').select(SCHEDULE).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as ScheduleRow | null;
}

export type DeliveryRow = Who & {
  id: string; schedule_id: string | null; beneficiary_id: string | null; batch_id: string | null; service_id: string; provider_id: string; branch_id: string; department_id: string | null;
  program_id: string | null; starts_on: string; ends_on: string; external: boolean; charges: number; cost: number; contribution: number; effort: string | null; recommendation: string | null;
  receipt_no: string | null; outcome: string | null; outcome_note: string | null; remarks: string | null;
};
const DELIVERY = `id, schedule_id, beneficiary_id, batch_id, service_id, provider_id, branch_id, department_id, program_id, starts_on, ends_on, external, charges, cost, contribution, effort, recommendation, receipt_no, outcome, outcome_note, remarks, ${WHO}`;

export async function listDeliveries(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('service_deliveries').select(DELIVERY, { count: 'exact' }).eq('organization_id', me.organization.id);
  query = (await workFilter(me.organization.id, q))(query);
  const r = q.ranges.on;
  if (r?.from) query = query.gte('starts_on', r.from);
  if (r?.to) query = query.lte('starts_on', r.to);
  const sort = q.sort ?? { key: 'starts_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('created_at', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as DeliveryRow[], total: count ?? 0 };
}

export async function getDelivery(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('service_deliveries').select(DELIVERY).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as unknown as DeliveryRow | null;
}

export type SessionRow = Who & {
  id: string; beneficiary_id: string | null; batch_id: string | null; service_id: string; session_on: string; starts_at: string; ends_at: string;
  type_id: string; provider_id: string; status_id: string; remarks: string | null;
};
const SESSION = `id, beneficiary_id, batch_id, service_id, session_on, starts_at, ends_at, type_id, provider_id, status_id, remarks, ${WHO}`;

export async function listSessions(me: Membership, q: ListQuery, myProvider: string | null) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('service_sessions').select(SESSION, { count: 'exact' }).eq('organization_id', me.organization.id);
  query = (await workFilter(me.organization.id, q))(query);
  if (f('mine') === '1') query = query.eq('provider_id', myProvider ?? '00000000-0000-0000-0000-000000000000');
  const r = q.ranges.on;
  if (r?.from) query = query.gte('session_on', r.from);
  if (r?.to) query = query.lte('session_on', r.to);
  const sort = q.sort ?? { key: 'session_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('starts_at').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as SessionRow[], total: count ?? 0 };
}

/** The name, file number and branch of one beneficiary or batch, for the top of a form. */
export async function whoIs(orgId: string, kind: 'beneficiary' | 'batch', id: string) {
  const supabase = await supabaseServer();
  if (kind === 'beneficiary') {
    const { data, error } = await supabase.from('beneficiaries').select('id, name, file_no, branch_id').eq('organization_id', orgId).eq('id', id).is('trashed_at', null).maybeSingle();
    if (error) throw error;
    return data && { kind, id: data.id, name: `${data.name} (${data.file_no})`, branch_id: data.branch_id };
  }
  const { data, error } = await supabase.from('batches').select('id, name, branch_id, closed_on').eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data && !data.closed_on ? { kind, id: data.id, name: data.name, branch_id: data.branch_id } : null;
}
export type WhoIs = NonNullable<Awaited<ReturnType<typeof whoIs>>>;
