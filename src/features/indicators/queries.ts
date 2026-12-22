import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import { currentValue, progressPct, trackStatus, type TrackStatus } from '@/lib/program/indicators';
import type { IndicatorSource } from '@/lib/legacy/database.types';
import { NON_CUMULATIVE } from './schema';

export type IndicatorView = {
  id: string;
  programId: string;
  programName: string;
  programStart: string | null;
  code: string;
  name: string;
  level: 'output' | 'outcome' | 'impact';
  unit: 'number' | 'percent' | 'currency';
  direction: 'increase' | 'decrease';
  baseline: number;
  target: number;
  targetDate: string | null;
  frequency: 'monthly' | 'quarterly' | 'half_yearly' | 'annual';
  source: IndicatorSource;
  serviceId: string | null;
  toolId: string | null;
  disaggregateBySex: boolean;
  meansOfVerification: string | null;
  values: { periodKey: string; periodStart: string; periodEnd: string; value: number; female: number | null; male: number | null; origin: string; note: string | null }[];
  current: number | null;
  progress: number | null;
  status: TrackStatus;
};

export async function listIndicators(orgId: string, today: string, programId?: string): Promise<IndicatorView[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('indicators')
    .select('*, program:programs(name, start_date), indicator_values(period_key, period_start, period_end, value, value_female, value_male, origin, note)')
    .eq('organization_id', orgId)
    .eq('active', true)
    .order('sort_order')
    .order('code');
  if (programId) q = q.eq('program_id', programId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map((i) => {
    const values = (i.indicator_values ?? [])
      .map((v) => ({ periodKey: v.period_key, periodStart: v.period_start, periodEnd: v.period_end, value: Number(v.value), female: v.value_female === null ? null : Number(v.value_female), male: v.value_male === null ? null : Number(v.value_male), origin: v.origin, note: v.note }))
      .sort((a, b) => a.periodStart.localeCompare(b.periodStart));
    const cfg = (i.source_config ?? {}) as { service_id?: string; tool_id?: string };
    const cur = currentValue(i.unit, values.map((v) => ({ period_start: v.periodStart, value: v.value })), !NON_CUMULATIVE.has(i.source));
    const base = Number(i.baseline);
    const target = Number(i.target);
    const prog = progressPct(base, target, cur === null ? null : i.unit !== 'percent' && !NON_CUMULATIVE.has(i.source) ? base + cur : cur);
    return {
      id: i.id,
      programId: i.program_id,
      programName: i.program?.name ?? '—',
      programStart: i.program?.start_date ?? null,
      code: i.code,
      name: i.name,
      level: i.level,
      unit: i.unit,
      direction: i.direction,
      baseline: base,
      target,
      targetDate: i.target_date,
      frequency: i.frequency,
      source: i.source,
      serviceId: cfg.service_id ?? null,
      toolId: cfg.tool_id ?? null,
      disaggregateBySex: i.disaggregate_by_sex,
      meansOfVerification: i.means_of_verification,
      values,
      current: cur,
      progress: prog,
      status: trackStatus(prog, i.program?.start_date ?? null, i.target_date, today),
    };
  });
}

export type MilestoneView = { id: string; programId: string; programName: string; title: string; description: string | null; dueDate: string; status: 'planned' | 'in_progress' | 'achieved' | 'delayed' | 'dropped'; achievedOn: string | null; progressNote: string | null; ownerMemberId: string | null; indicatorId: string | null };

export async function listMilestones(orgId: string, programId?: string): Promise<MilestoneView[]> {
  const supabase = await supabaseServer();
  let q = supabase.from('milestones').select('*, program:programs(name)').eq('organization_id', orgId).order('due_date');
  if (programId) q = q.eq('program_id', programId);
  const { data } = await q;
  return (data ?? []).map((m) => ({ id: m.id, programId: m.program_id, programName: m.program?.name ?? '—', title: m.title, description: m.description, dueDate: m.due_date, status: m.status, achievedOn: m.achieved_on, progressNote: m.progress_note, ownerMemberId: m.owner_member_id, indicatorId: m.indicator_id }));
}
