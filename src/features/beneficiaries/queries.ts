import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { ListQuery } from '@/lib/views/filters';
import type { BeneficiarySection, Json } from '@/lib/legacy/database.types';

export const BENEFICIARY_SORTS = ['full_name', 'code', 'registered_on', 'dob'];

export type BeneficiaryRow = {
  id: string;
  code: string;
  fullName: string;
  sex: 'female' | 'male' | 'other';
  dob: string | null;
  dobEstimated: boolean;
  phone: string | null;
  placePath: string | null;
  programId: string | null;
  programName: string | null;
  status: 'active' | 'inactive' | 'exited' | 'deceased';
  consentStatus: 'given' | 'guardian_given' | 'withdrawn' | 'missing';
  registeredOn: string;
  photoFileId: string | null;
};

const SELECT =
  'id, code, full_name, sex, dob, dob_estimated, phone, primary_program_id, status, consent_status, registered_on, photo_file_id, place:places(path), program:programs(name)';

type Raw = {
  id: string;
  code: string;
  full_name: string;
  sex: 'female' | 'male' | 'other';
  dob: string | null;
  dob_estimated: boolean;
  phone: string | null;
  primary_program_id: string | null;
  status: BeneficiaryRow['status'];
  consent_status: BeneficiaryRow['consentStatus'];
  registered_on: string;
  photo_file_id: string | null;
  place: { path: string } | null;
  program: { name: string } | null;
};
const toRow = (b: Raw): BeneficiaryRow => ({
  id: b.id,
  code: b.code,
  fullName: b.full_name,
  sex: b.sex,
  dob: b.dob,
  dobEstimated: b.dob_estimated,
  phone: b.phone,
  placePath: b.place?.path ?? null,
  programId: b.primary_program_id,
  programName: b.program?.name ?? null,
  status: b.status,
  consentStatus: b.consent_status,
  registeredOn: b.registered_on,
  photoFileId: b.photo_file_id,
});

/** Scope applies through RLS (private.beneficiary_visible): coordinators only ever get their programs' people. */
export async function listBeneficiaries(orgId: string, q: ListQuery): Promise<{ rows: BeneficiaryRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase.from('beneficiaries').select(SELECT, { count: 'exact' }).eq('organization_id', orgId).is('deleted_at', null);
  if (q.filters.program?.length) query = query.in('primary_program_id', q.filters.program);
  if (q.filters.sex?.length) query = query.in('sex', q.filters.sex as BeneficiaryRow['sex'][]);
  if (q.filters.status?.length) query = query.in('status', q.filters.status as BeneficiaryRow['status'][]);
  if (q.filters.consent?.length) query = query.in('consent_status', q.filters.consent as BeneficiaryRow['consentStatus'][]);
  if (q.ranges.registered?.from) query = query.gte('registered_on', q.ranges.registered.from);
  if (q.ranges.registered?.to) query = query.lte('registered_on', q.ranges.registered.to);
  if (q.q) {
    const term = q.q.replace(/[%,()]/g, ' ').trim();
    query = /^\d{10}$/.test(term)
      ? query.eq('phone', term)
      : query.or(`name_norm.ilike.%${term.toLowerCase()}%,code.ilike.%${term}%`);
  }
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('registered_on', { ascending: false });
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  return { total: count ?? 0, rows: ((data ?? []) as unknown as Raw[]).map(toRow) };
}

export type BeneficiaryDetail = BeneficiaryRow & {
  guardianName: string | null;
  guardianRelation: string | null;
  address: string | null;
  placeId: string | null;
  branchId: string | null;
  aadhaarLast4: string | null;
  customFields: Record<string, unknown>;
  enrolments: { id: string; programId: string; programName: string; enrolledOn: string; exitedOn: string | null; status: string; exitReason: string | null }[];
  consents: {
    id: string;
    version: string;
    items: Record<string, boolean>;
    givenBy: 'self' | 'guardian';
    guardianName: string | null;
    method: string;
    givenAt: string;
    withdrawnAt: string | null;
    withdrawReason: string | null;
    fileId: string | null;
  }[];
  locations: { id: string; path: string; address: string | null; fromDate: string; toDate: string | null; reason: string | null }[];
  services: { id: string; serviceName: string; serviceNameHi: string | null; status: string; scheduledOn: string; availedOn: string | null; outcome: string | null }[];
};

export async function getBeneficiary(orgId: string, id: string): Promise<BeneficiaryDetail | null> {
  const supabase = await supabaseServer();
  const { data: b } = await supabase
    .from('beneficiaries')
    .select(`${SELECT}, guardian_name, guardian_relation, address, place_id, branch_id, aadhaar_last4, custom_fields`)
    .eq('organization_id', orgId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!b) return null;
  const [{ data: enrolments }, { data: consents }, { data: locations }, { data: services }] = await Promise.all([
    supabase.from('enrolments').select('id, program_id, enrolled_on, exited_on, status, exit_reason, program:programs(name)').eq('beneficiary_id', id).order('enrolled_on', { ascending: false }),
    supabase.from('beneficiary_consents').select('*').eq('beneficiary_id', id).order('given_at', { ascending: false }),
    supabase.from('beneficiary_locations').select('id, address, from_date, to_date, reason, place:places(path)').eq('beneficiary_id', id).order('from_date', { ascending: false }),
    supabase
      .from('service_schedules')
      .select('id, status, scheduled_on, availed_on, outcome, service:services_catalogue(name_en, name_hi)')
      .eq('beneficiary_id', id)
      .order('scheduled_on', { ascending: false })
      .limit(100),
  ]);
  return {
    ...toRow(b as unknown as Raw),
    guardianName: b.guardian_name,
    guardianRelation: b.guardian_relation,
    address: b.address,
    placeId: b.place_id,
    branchId: b.branch_id,
    aadhaarLast4: b.aadhaar_last4,
    customFields: (b.custom_fields ?? {}) as Record<string, unknown>,
    enrolments: (enrolments ?? []).map((e) => ({
      id: e.id,
      programId: e.program_id,
      programName: e.program?.name ?? '—',
      enrolledOn: e.enrolled_on,
      exitedOn: e.exited_on,
      status: e.status,
      exitReason: e.exit_reason,
    })),
    consents: (consents ?? []).map((c) => ({
      id: c.id,
      version: c.version,
      items: (c.items ?? {}) as Record<string, boolean>,
      givenBy: c.given_by,
      guardianName: c.guardian_name,
      method: c.method,
      givenAt: c.given_at,
      withdrawnAt: c.withdrawn_at,
      withdrawReason: c.withdraw_reason,
      fileId: c.file_id,
    })),
    locations: (locations ?? []).map((l) => ({ id: l.id, path: l.place?.path ?? '—', address: l.address, fromDate: l.from_date, toDate: l.to_date, reason: l.reason })),
    services: (services ?? []).map((s) => ({
      id: s.id,
      serviceName: s.service?.name_en ?? '—',
      serviceNameHi: s.service?.name_hi ?? null,
      status: s.status,
      scheduledOn: s.scheduled_on,
      availedOn: s.availed_on,
      outcome: s.outcome,
    })),
  };
}

/** Beneficiary File sections the user may read (RLS hides sensitive ones without pii.medical.view). */
export async function getSections(beneficiaryId: string): Promise<Partial<Record<BeneficiarySection, { data: Record<string, Json>; updatedAt: string }>>> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from('beneficiary_sections').select('section, data, updated_at').eq('beneficiary_id', beneficiaryId);
  return Object.fromEntries((data ?? []).map((s) => [s.section, { data: (s.data ?? {}) as Record<string, Json>, updatedAt: s.updated_at }]));
}

/** Small search for pickers (participants, attendance): name, code or phone, in scope. */
export async function searchBeneficiaries(orgId: string, term: string, programId?: string, limit = 20) {
  const supabase = await supabaseServer();
  const t = term.replace(/[%,()]/g, ' ').trim();
  let q = supabase
    .from('beneficiaries')
    .select('id, code, full_name, sex, dob, place:places(path)')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .eq('status', 'active')
    .limit(limit);
  if (t) q = /^\d{10}$/.test(t) ? q.eq('phone', t) : q.or(`name_norm.ilike.%${t.toLowerCase()}%,code.ilike.%${t}%`);
  if (programId) q = q.eq('primary_program_id', programId);
  const { data } = await q.order('full_name');
  return (data ?? []).map((b) => ({ id: b.id, code: b.code, name: b.full_name, sex: b.sex, dob: b.dob, place: b.place?.path ?? null }));
}
