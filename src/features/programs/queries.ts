import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { ListQuery } from '@/lib/views/filters';
import type { ProgramStatus } from '@/lib/legacy/database.types';

export type ProgramRow = {
  id: string;
  code: string;
  name: string;
  status: ProgramStatus;
  focusArea: string | null;
  subFocus: string | null;
  coordinatorMemberId: string | null;
  coordinator: string | null;
  startDate: string | null;
  endDate: string | null;
  beneficiaries: number;
};

export const PROGRAM_SORTS = ['name', 'code', 'start_date', 'status'];

const personName = (p: { full_name: string | null; email: string | null } | null | undefined) =>
  p?.full_name || p?.email?.split('@')[0] || null;

export async function listPrograms(orgId: string, q: ListQuery): Promise<{ rows: ProgramRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase
    .from('programs')
    .select(
      'id, code, name, status, focus_area, sub_focus, coordinator_member_id, start_date, end_date, coordinator:organization_members(profile:profiles!organization_members_profile_fkey(full_name, email))',
      { count: 'exact' },
    )
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (q.filters.status?.length) query = query.in('status', q.filters.status as ProgramStatus[]);
  if (q.filters.focus?.length) query = query.in('focus_area', q.filters.focus);
  if (q.q) {
    const term = q.q.replace(/[%,()]/g, ' ');
    query = query.or(`name.ilike.%${term}%,code.ilike.%${term}%`);
  }
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('name');
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  const ids = (data ?? []).map((p) => p.id);
  const counts = await enrolmentCounts(ids);
  return {
    total: count ?? 0,
    rows: (data ?? []).map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      status: p.status,
      focusArea: p.focus_area,
      subFocus: p.sub_focus,
      coordinatorMemberId: p.coordinator_member_id,
      coordinator: personName(p.coordinator?.profile),
      startDate: p.start_date,
      endDate: p.end_date,
      beneficiaries: counts[p.id] ?? 0,
    })),
  };
}

/** Active enrolments per program (RLS: only people the user may see are counted). */
export async function enrolmentCounts(programIds: string[]): Promise<Record<string, number>> {
  if (!programIds.length) return {};
  const supabase = await supabaseServer();
  const out: Record<string, number> = {};
  await Promise.all(
    programIds.map(async (id) => {
      const { count } = await supabase.from('enrolments').select('id', { count: 'exact', head: true }).eq('program_id', id).eq('status', 'active');
      out[id] = count ?? 0;
    }),
  );
  return out;
}

/** Programs the user can work in (scope applies), for pickers. */
export async function programOptions(orgId: string, includeClosed = false) {
  const supabase = await supabaseServer();
  let q = supabase.from('programs').select('id, code, name, status').eq('organization_id', orgId).is('deleted_at', null).order('name');
  if (!includeClosed) q = q.in('status', ['draft', 'active', 'on_hold']);
  const { data } = await q;
  return (data ?? []).map((p) => ({ id: p.id, code: p.code, name: p.name, status: p.status }));
}

export type ProgramDetail = {
  id: string;
  code: string;
  name: string;
  status: ProgramStatus;
  focusArea: string | null;
  subFocus: string | null;
  objectives: string | null;
  donorNames: string | null;
  grantRef: string | null;
  startDate: string | null;
  endDate: string | null;
  milestoneInterval: 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
  branchIds: string[];
  fcFunded: boolean;
  coordinatorMemberId: string | null;
  coordinator: string | null;
};

export async function getProgram(orgId: string, id: string): Promise<ProgramDetail | null> {
  const supabase = await supabaseServer();
  const { data: p } = await supabase
    .from('programs')
    .select('*, coordinator:organization_members(profile:profiles!organization_members_profile_fkey(full_name, email))')
    .eq('organization_id', orgId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!p) return null;
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    status: p.status,
    focusArea: p.focus_area,
    subFocus: p.sub_focus,
    objectives: p.objectives,
    donorNames: p.donor_names,
    grantRef: p.grant_ref,
    startDate: p.start_date,
    endDate: p.end_date,
    milestoneInterval: p.milestone_interval,
    branchIds: p.branch_ids,
    fcFunded: p.fc_funded,
    coordinatorMemberId: p.coordinator_member_id,
    coordinator: personName(p.coordinator?.profile),
  };
}

export type TeamRow = { id: string; memberId: string; name: string; role: string; fromDate: string };

export async function programTeam(programId: string): Promise<TeamRow[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from('program_members')
    .select('id, member_id, role, from_date, member:organization_members(profile:profiles!organization_members_profile_fkey(full_name, email))')
    .eq('program_id', programId)
    .is('to_date', null)
    .order('role');
  return (data ?? []).map((m) => ({ id: m.id, memberId: m.member_id, name: personName(m.member?.profile) ?? '—', role: m.role, fromDate: m.from_date }));
}

export async function programStats(orgId: string, programId: string) {
  const supabase = await supabaseServer();
  const [{ count: enrolled }, { count: availed }, { count: scheduled }, { count: activities }] = await Promise.all([
    supabase.from('enrolments').select('id', { count: 'exact', head: true }).eq('program_id', programId).eq('status', 'active'),
    supabase.from('service_schedules').select('id', { count: 'exact', head: true }).eq('program_id', programId).eq('status', 'availed'),
    supabase.from('service_schedules').select('id', { count: 'exact', head: true }).eq('program_id', programId).eq('status', 'scheduled'),
    supabase.from('activities').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).eq('program_id', programId).is('deleted_at', null),
  ]);
  return { enrolled: enrolled ?? 0, availed: availed ?? 0, scheduled: scheduled ?? 0, activities: activities ?? 0 };
}

/** Recent rows for the detail tabs. */
export async function programTabsData(orgId: string, programId: string) {
  const supabase = await supabaseServer();
  const [{ data: people }, { data: services }, { data: activities }] = await Promise.all([
    supabase
      .from('enrolments')
      .select('enrolled_on, beneficiary:beneficiaries(id, code, full_name, sex, consent_status)')
      .eq('program_id', programId)
      .eq('status', 'active')
      .order('enrolled_on', { ascending: false })
      .limit(50),
    supabase
      .from('service_schedules')
      .select('id, status, scheduled_on, availed_on, beneficiary:beneficiaries(id, full_name, code), service:services_catalogue(name_en, name_hi)')
      .eq('program_id', programId)
      .order('scheduled_on', { ascending: false })
      .limit(50),
    supabase
      .from('activities')
      .select('id, name, start_date, status, activity_type')
      .eq('organization_id', orgId)
      .eq('program_id', programId)
      .is('deleted_at', null)
      .order('start_date', { ascending: false })
      .limit(50),
  ]);
  return {
    people: (people ?? []).flatMap((e) => (e.beneficiary ? [{ ...e.beneficiary, enrolledOn: e.enrolled_on }] : [])),
    services: (services ?? []).map((s) => ({
      id: s.id,
      status: s.status,
      date: s.availed_on ?? s.scheduled_on,
      person: s.beneficiary ? { id: s.beneficiary.id, name: s.beneficiary.full_name, code: s.beneficiary.code } : null,
      service: s.service ? { en: s.service.name_en, hi: s.service.name_hi } : null,
    })),
    activities: (activities ?? []).map((a) => ({ id: a.id, name: a.name, date: a.start_date, status: a.status, type: a.activity_type })),
  };
}

export async function memberOptions(orgId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from('organization_members')
    .select('id, profile:profiles!organization_members_profile_fkey(full_name, email)')
    .eq('organization_id', orgId)
    .eq('status', 'active');
  return (data ?? []).map((m) => ({ id: m.id, name: personName(m.profile) ?? '—' })).sort((a, b) => a.name.localeCompare(b.name));
}
