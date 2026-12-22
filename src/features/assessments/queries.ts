import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { Question } from '@/lib/program/assessment-score';

export type Tool = { id: string; name: string; description: string | null; programId: string | null; questions: Question[]; maxScore: number; higherIsBetter: boolean; version: number; active: boolean };

export async function listTools(orgId: string, includeInactive = false): Promise<Tool[]> {
  const supabase = await supabaseServer();
  let q = supabase.from('assessment_tools').select('*').eq('organization_id', orgId).order('name');
  if (!includeInactive) q = q.eq('active', true);
  const { data } = await q;
  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    programId: t.program_id,
    questions: (t.questions ?? []) as unknown as Question[],
    maxScore: Number(t.max_score),
    higherIsBetter: t.higher_is_better,
    version: t.version,
    active: t.active,
  }));
}

export type AssessmentRow = { id: string; date: string; stage: string; scorePct: number; score: number; toolName: string; toolId: string; person: { id: string; name: string; code: string } | null };

export async function listAssessments(orgId: string, f: { toolId?: string; programId?: string; beneficiaryId?: string; limit?: number }): Promise<AssessmentRow[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('assessments')
    .select('id, assessed_on, stage, score, score_pct, tool_id, tool:assessment_tools(name), beneficiary:beneficiaries(id, full_name, code)')
    .eq('organization_id', orgId)
    .order('assessed_on', { ascending: false })
    .limit(f.limit ?? 200);
  if (f.toolId) q = q.eq('tool_id', f.toolId);
  if (f.programId) q = q.eq('program_id', f.programId);
  if (f.beneficiaryId) q = q.eq('beneficiary_id', f.beneficiaryId);
  const { data } = await q;
  return (data ?? []).map((a) => ({
    id: a.id,
    date: a.assessed_on,
    stage: a.stage,
    scorePct: Number(a.score_pct),
    score: Number(a.score),
    toolId: a.tool_id,
    toolName: a.tool?.name ?? '—',
    person: a.beneficiary ? { id: a.beneficiary.id, name: a.beneficiary.full_name, code: a.beneficiary.code } : null,
  }));
}

/** Baseline → latest change for a tool: how many improved, average change in percentage points. */
export async function toolChange(orgId: string, toolId: string, programId?: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('assessment_change', { p_org: orgId, p_tool: toolId, p_program: programId ?? null });
  const rows = (data ?? []).map((r) => ({ ...r, change: Number(r.change), baseline: Number(r.baseline), latest: Number(r.latest) }));
  const n = rows.length;
  return {
    pairs: n,
    improved: rows.filter((r) => r.change > 0).length,
    avgBaseline: n ? Math.round((rows.reduce((a, r) => a + r.baseline, 0) / n) * 10) / 10 : null,
    avgLatest: n ? Math.round((rows.reduce((a, r) => a + r.latest, 0) / n) * 10) / 10 : null,
    avgChange: n ? Math.round((rows.reduce((a, r) => a + r.change, 0) / n) * 10) / 10 : null,
  };
}
