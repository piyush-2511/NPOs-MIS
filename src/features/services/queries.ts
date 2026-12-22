import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { ListQuery } from '@/lib/views/filters';
import type { ServiceCategory, ServiceStatus } from '@/lib/legacy/database.types';

export type ServiceOptions = {
  programs: { id: string; name: string }[];
  services: { id: string; code: string; nameEn: string; nameHi: string | null; unit: string; programIds: string[] }[];
  providers: { id: string; name: string; serviceIds: string[] }[];
};

/** Programs (in scope), active services and providers for schedule/avail/session forms. */
export async function serviceOptions(orgId: string): Promise<ServiceOptions> {
  const supabase = await supabaseServer();
  const [{ data: programs }, { data: services }, { data: providers }] = await Promise.all([
    supabase.from('programs').select('id, name').eq('organization_id', orgId).is('deleted_at', null).in('status', ['draft', 'active', 'on_hold']).order('name'),
    supabase.from('services_catalogue').select('id, code, name_en, name_hi, unit, program_ids').eq('organization_id', orgId).eq('active', true).order('name_en'),
    supabase.from('service_providers').select('id, name, service_ids').eq('organization_id', orgId).eq('active', true).order('name'),
  ]);
  return {
    programs: (programs ?? []).map((p) => ({ id: p.id, name: p.name })),
    services: (services ?? []).map((s) => ({ id: s.id, code: s.code, nameEn: s.name_en, nameHi: s.name_hi, unit: s.unit, programIds: s.program_ids })),
    providers: (providers ?? []).map((p) => ({ id: p.id, name: p.name, serviceIds: p.service_ids })),
  };
}

export type CatalogueRow = {
  id: string;
  code: string;
  nameEn: string;
  nameHi: string | null;
  category: ServiceCategory;
  unit: string;
  description: string | null;
  programIds: string[];
  active: boolean;
};

export async function listCatalogue(orgId: string): Promise<CatalogueRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('services_catalogue').select('*').eq('organization_id', orgId).order('active', { ascending: false }).order('name_en');
  if (error) throw error;
  return (data ?? []).map((s) => ({
    id: s.id,
    code: s.code,
    nameEn: s.name_en,
    nameHi: s.name_hi,
    category: s.category,
    unit: s.unit,
    description: s.description,
    programIds: s.program_ids,
    active: s.active,
  }));
}

export type ProviderRow = {
  id: string;
  name: string;
  kind: 'staff' | 'organisation' | 'individual' | 'government';
  memberId: string | null;
  phone: string | null;
  email: string | null;
  serviceIds: string[];
  active: boolean;
};

export async function listProviders(orgId: string): Promise<ProviderRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('service_providers').select('*').eq('organization_id', orgId).order('active', { ascending: false }).order('name');
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    kind: p.kind,
    memberId: p.member_id,
    phone: p.phone,
    email: p.email,
    serviceIds: p.service_ids,
    active: p.active,
  }));
}

export type ScheduleRow = {
  id: string;
  status: ServiceStatus;
  scheduledOn: string;
  availedOn: string | null;
  quantity: number;
  outcome: string | null;
  outcomeRating: string | null;
  cancelReason: string | null;
  rescheduledToId: string | null;
  rescheduledFromId: string | null;
  sessionId: string | null;
  person: { id: string; name: string; code: string } | null;
  programId: string;
  programName: string;
  serviceId: string;
  serviceName: string;
  serviceNameHi: string | null;
  providerName: string | null;
};

export const SCHEDULE_SORTS = ['scheduled_on', 'availed_on', 'status'];

export async function listSchedules(orgId: string, q: ListQuery, fixedStatus?: ServiceStatus): Promise<{ rows: ScheduleRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase
    .from('service_schedules')
    .select(
      'id, status, scheduled_on, availed_on, quantity, outcome, outcome_rating, cancel_reason, rescheduled_to_id, rescheduled_from_id, session_id, program_id, service_id, beneficiary:beneficiaries(id, full_name, code), program:programs(name), service:services_catalogue(name_en, name_hi), provider:service_providers(name)',
      { count: 'exact' },
    )
    .eq('organization_id', orgId);
  if (fixedStatus) query = query.eq('status', fixedStatus);
  else if (q.filters.status?.length) query = query.in('status', q.filters.status as ServiceStatus[]);
  if (q.filters.program?.length) query = query.in('program_id', q.filters.program);
  if (q.filters.service?.length) query = query.in('service_id', q.filters.service);
  const dateCol = fixedStatus === 'availed' ? 'availed_on' : 'scheduled_on';
  if (q.ranges.date?.from) query = query.gte(dateCol, q.ranges.date.from);
  if (q.ranges.date?.to) query = query.lte(dateCol, q.ranges.date.to);
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order(dateCol, { ascending: fixedStatus === 'scheduled' });
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  return {
    total: count ?? 0,
    rows: (data ?? []).map((s) => ({
      id: s.id,
      status: s.status,
      scheduledOn: s.scheduled_on,
      availedOn: s.availed_on,
      quantity: Number(s.quantity),
      outcome: s.outcome,
      outcomeRating: s.outcome_rating,
      cancelReason: s.cancel_reason,
      rescheduledToId: s.rescheduled_to_id,
      rescheduledFromId: s.rescheduled_from_id,
      sessionId: s.session_id,
      person: s.beneficiary ? { id: s.beneficiary.id, name: s.beneficiary.full_name, code: s.beneficiary.code } : null,
      programId: s.program_id,
      programName: s.program?.name ?? '—',
      serviceId: s.service_id,
      serviceName: s.service?.name_en ?? '—',
      serviceNameHi: s.service?.name_hi ?? null,
      providerName: s.provider?.name ?? null,
    })),
  };
}

export async function scheduleCounts(orgId: string) {
  const supabase = await supabaseServer();
  const c = async (status: ServiceStatus) =>
    (await supabase.from('service_schedules').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).eq('status', status)).count ?? 0;
  const [scheduled, availed, cancelled] = await Promise.all([c('scheduled'), c('availed'), c('cancelled')]);
  const { count: sessions } = await supabase.from('service_sessions').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).is('deleted_at', null);
  return { scheduled, availed, cancelled, sessions: sessions ?? 0 };
}

export type SessionRow = {
  id: string;
  title: string;
  sessionDate: string;
  startTime: string | null;
  status: 'planned' | 'held' | 'cancelled';
  capacity: number | null;
  programId: string;
  programName: string;
  serviceId: string;
  serviceName: string;
  providerName: string | null;
  placePath: string | null;
  present: number;
};

export async function listSessions(orgId: string, q: ListQuery): Promise<{ rows: SessionRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase
    .from('service_sessions')
    .select('id, title, session_date, start_time, status, capacity, program_id, service_id, program:programs(name), service:services_catalogue(name_en), provider:service_providers(name), place:places(path)', {
      count: 'exact',
    })
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (q.filters.program?.length) query = query.in('program_id', q.filters.program);
  if (q.filters.status?.length) query = query.in('status', q.filters.status as SessionRow['status'][]);
  if (q.ranges.date?.from) query = query.gte('session_date', q.ranges.date.from);
  if (q.ranges.date?.to) query = query.lte('session_date', q.ranges.date.to);
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('session_date', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  const ids = (data ?? []).map((s) => s.id);
  const { data: att } = ids.length
    ? await supabase.from('session_attendance').select('session_id').in('session_id', ids).eq('status', 'present')
    : { data: [] as { session_id: string }[] };
  const present = new Map<string, number>();
  for (const a of att ?? []) present.set(a.session_id, (present.get(a.session_id) ?? 0) + 1);
  return {
    total: count ?? 0,
    rows: (data ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      sessionDate: s.session_date,
      startTime: s.start_time,
      status: s.status,
      capacity: s.capacity,
      programId: s.program_id,
      programName: s.program?.name ?? '—',
      serviceId: s.service_id,
      serviceName: s.service?.name_en ?? '—',
      providerName: s.provider?.name ?? null,
      placePath: s.place?.path ?? null,
      present: present.get(s.id) ?? 0,
    })),
  };
}

/** People to mark in a session: everyone enrolled in its program, with any attendance already recorded. */
export async function sessionRoster(sessionId: string, programId: string) {
  const supabase = await supabaseServer();
  const [{ data: enrolled }, { data: marked }] = await Promise.all([
    supabase
      .from('enrolments')
      .select('beneficiary:beneficiaries(id, code, full_name)')
      .eq('program_id', programId)
      .eq('status', 'active')
      .limit(1000),
    supabase.from('session_attendance').select('beneficiary_id, status').eq('session_id', sessionId),
  ]);
  const status = new Map((marked ?? []).map((m) => [m.beneficiary_id, m.status]));
  return (enrolled ?? [])
    .flatMap((e) => (e.beneficiary ? [{ id: e.beneficiary.id, code: e.beneficiary.code, name: e.beneficiary.full_name, status: status.get(e.beneficiary.id) ?? null }] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
}
