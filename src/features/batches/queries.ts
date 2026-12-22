import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';

export type BatchRow = {
  id: string;
  code: string;
  name: string;
  programId: string;
  programName: string;
  startDate: string;
  endDate: string | null;
  capacity: number | null;
  status: 'planned' | 'running' | 'completed' | 'cancelled';
  members: number;
  placePath: string | null;
};

export async function listBatches(orgId: string, programId?: string): Promise<BatchRow[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('batches')
    .select('id, code, name, program_id, start_date, end_date, capacity, status, program:programs(name), place:places(path), batch_members(count)')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .order('start_date', { ascending: false })
    .limit(500);
  if (programId) q = q.eq('program_id', programId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((b) => ({
    id: b.id,
    code: b.code,
    name: b.name,
    programId: b.program_id,
    programName: b.program?.name ?? '—',
    startDate: b.start_date,
    endDate: b.end_date,
    capacity: b.capacity,
    status: b.status,
    members: (b.batch_members as unknown as { count: number }[])?.[0]?.count ?? 0,
    placePath: b.place?.path ?? null,
  }));
}

export async function getBatch(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const { data: b } = await supabase
    .from('batches')
    .select('*, program:programs(name), place:places(path), branch:branches(name)')
    .eq('organization_id', orgId)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle();
  if (!b) return null;
  const [{ data: members }, { data: att }, { data: sessions }] = await Promise.all([
    supabase.from('batch_members').select('id, beneficiary_id, joined_on, status, beneficiary:beneficiaries(code, full_name, sex)').eq('batch_id', id).order('joined_on'),
    supabase.rpc('batch_attendance', { p_batch: id }),
    supabase.from('service_sessions').select('id, title, session_date, status').eq('batch_id', id).is('deleted_at', null).order('session_date'),
  ]);
  const pct = new Map((att ?? []).map((a) => [a.beneficiary_id, a]));
  return {
    id: b.id,
    code: b.code,
    name: b.name,
    programId: b.program_id,
    programName: b.program?.name ?? '—',
    placePath: b.place?.path ?? null,
    branchName: b.branch?.name ?? null,
    startDate: b.start_date,
    endDate: b.end_date,
    capacity: b.capacity,
    scheduleNote: b.schedule_note,
    minAttendancePct: b.min_attendance_pct,
    status: b.status,
    branchId: b.branch_id,
    placeId: b.place_id,
    facilitatorMemberId: b.facilitator_member_id,
    sessions: (sessions ?? []).map((s) => ({ id: s.id, title: s.title, date: s.session_date, status: s.status })),
    members: (members ?? []).map((m) => ({
      id: m.id,
      beneficiaryId: m.beneficiary_id,
      code: m.beneficiary?.code ?? '',
      name: m.beneficiary?.full_name ?? '—',
      sex: m.beneficiary?.sex ?? 'other',
      status: m.status,
      present: Number(pct.get(m.beneficiary_id)?.present ?? 0),
      sessions: Number(pct.get(m.beneficiary_id)?.sessions ?? 0),
      pct: Number(pct.get(m.beneficiary_id)?.pct ?? 0),
    })),
  };
}
export type BatchDetail = NonNullable<Awaited<ReturnType<typeof getBatch>>>;
