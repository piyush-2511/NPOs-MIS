import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { ListQuery } from '@/lib/views/filters';

export const ACTIVITY_SORTS = ['start_date', 'name', 'status'];

export type ActivityRow = {
  id: string;
  name: string;
  programId: string;
  programName: string;
  activityType: string;
  startDate: string;
  endDate: string | null;
  placePath: string | null;
  status: 'planned' | 'done' | 'cancelled';
  registered: number;
  unregistered: number;
};

export async function listActivities(orgId: string, q: ListQuery): Promise<{ rows: ActivityRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase
    .from('activities')
    .select('id, name, program_id, activity_type, start_date, end_date, status, male_count, female_count, other_count, program:programs(name), place:places(path), activity_participants(count)', {
      count: 'exact',
    })
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (q.filters.program?.length) query = query.in('program_id', q.filters.program);
  if (q.filters.type?.length) query = query.in('activity_type', q.filters.type);
  if (q.filters.status?.length) query = query.in('status', q.filters.status as ActivityRow['status'][]);
  if (q.ranges.date?.from) query = query.gte('start_date', q.ranges.date.from);
  if (q.ranges.date?.to) query = query.lte('start_date', q.ranges.date.to);
  if (q.q) query = query.ilike('name', `%${q.q.replace(/[%,()]/g, ' ')}%`);
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('start_date', { ascending: false });
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  return {
    total: count ?? 0,
    rows: (data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      programId: a.program_id,
      programName: a.program?.name ?? '—',
      activityType: a.activity_type,
      startDate: a.start_date,
      endDate: a.end_date,
      placePath: a.place?.path ?? null,
      status: a.status,
      registered: (a.activity_participants as unknown as { count: number }[])?.[0]?.count ?? 0,
      unregistered: (a.male_count ?? 0) + (a.female_count ?? 0) + (a.other_count ?? 0),
    })),
  };
}

export type ActivityDetail = {
  id: string;
  name: string;
  programId: string;
  programName: string;
  branchId: string | null;
  providerId: string | null;
  providerName: string | null;
  departmentKey: string | null;
  activityType: string;
  startDate: string;
  endDate: string | null;
  placeId: string | null;
  placePath: string | null;
  donorRef: string | null;
  description: string | null;
  status: 'planned' | 'done' | 'cancelled';
  maleCount: number | null;
  femaleCount: number | null;
  otherCount: number | null;
  documents: { id: string; name: string }[];
  participants: { id: string; beneficiaryId: string; name: string; code: string; sex: string }[];
};

export async function getActivity(orgId: string, id: string): Promise<ActivityDetail | null> {
  const supabase = await supabaseServer();
  const { data: a } = await supabase
    .from('activities')
    .select('*, program:programs(name), place:places(path), provider:service_providers(name)')
    .eq('organization_id', orgId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!a) return null;
  const [{ data: people }, { data: docs }] = await Promise.all([
    supabase.from('activity_participants').select('id, beneficiary:beneficiaries(id, full_name, code, sex)').eq('activity_id', id).limit(2000),
    a.document_ids.length ? supabase.from('storage_files').select('id, name').in('id', a.document_ids) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  return {
    id: a.id,
    name: a.name,
    programId: a.program_id,
    programName: a.program?.name ?? '—',
    branchId: a.branch_id,
    providerId: a.provider_id,
    providerName: a.provider?.name ?? null,
    departmentKey: a.department_key,
    activityType: a.activity_type,
    startDate: a.start_date,
    endDate: a.end_date,
    placeId: a.place_id,
    placePath: a.place?.path ?? null,
    donorRef: a.donor_ref,
    description: a.description,
    status: a.status,
    maleCount: a.male_count,
    femaleCount: a.female_count,
    otherCount: a.other_count,
    documents: docs ?? [],
    participants: (people ?? []).flatMap((p) =>
      p.beneficiary ? [{ id: p.id, beneficiaryId: p.beneficiary.id, name: p.beneficiary.full_name, code: p.beneficiary.code, sex: p.beneficiary.sex }] : [],
    ),
  };
}
