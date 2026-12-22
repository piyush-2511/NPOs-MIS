import 'server-only';
import { localName } from '@/lib/i18n/label';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export type Template = { id: string; name: string; version: number; applies_to: 'beneficiary' | 'batch' | 'volunteer'; description: string | null; active: boolean; questions: { count: number }[] };
export type QuestionKind = 'text' | 'number' | 'date' | 'yes_no' | 'rating' | 'choice';
export type Question = {
  id: string; label: string; label_hi: string | null; kind: QuestionKind; list_id: string | null; required: boolean; sort: number; active: boolean;
  /** For a choice: the active values of its list, and any saved one that was switched off since. */
  options: { value: string; label: string; active: boolean }[];
};

export async function listTemplates(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('assessment_templates').select('id, name, version, applies_to, description, active, questions:assessment_questions(count)')
    .eq('organization_id', orgId).order('name').order('version', { ascending: false });
  if (error) throw error;
  return data as unknown as Template[];
}

export async function getTemplate(orgId: string, id: string, locale: string) {
  const supabase = await supabaseServer();
  const [t, q] = await Promise.all([
    supabase.from('assessment_templates').select('id, name, version, applies_to, description, active, questions:assessment_questions(count)').eq('organization_id', orgId).eq('id', id).maybeSingle(),
    supabase.from('assessment_questions').select('id, label, label_hi, kind, list_id, required, sort, active').eq('template_id', id).order('sort').order('label'),
  ]);
  if (t.error) throw t.error;
  if (q.error) throw q.error;
  if (!t.data) return null;
  const lists = [...new Set(q.data.map((x) => x.list_id).filter((x): x is string => !!x))];
  const values = lists.length
    ? await supabase.from('lookup_values').select('list_id, key, label, label_hi, active, sort').in('list_id', lists).order('sort')
    : { data: [], error: null };
  if (values.error) throw values.error;
  const questions: Question[] = q.data.map((x) => ({
    ...(x as Omit<Question, 'options'>),
    options: (values.data ?? []).filter((v) => v.list_id === x.list_id).map((v) => ({ value: v.key, label: localName(locale, v.label, v.label_hi), active: v.active })),
  }));
  return { template: t.data as unknown as Template, questions };
}

/** The lists a "choice" question can use. */
export async function choiceLists(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('lookup_lists').select('id, name, name_hi').eq('organization_id', orgId).order('name');
  if (error) throw error;
  return data.map((l) => ({ id: l.id, name: localName(locale, l.name, l.name_hi), active: true }));
}

export type AssessmentRow = {
  id: string; template_id: string; assessed_on: string; note: string | null; created_by: string | null;
  template: { name: string; version: number } | null;
  beneficiary: { id: string; name: string; file_no: string } | null; batch: { id: string; name: string } | null; volunteer: { id: string; name: string; file_no: string } | null;
};
const ROW = 'id, template_id, assessed_on, note, created_by, template:assessment_templates(name, version), beneficiary:beneficiaries(id, name, file_no), batch:batches(id, name), volunteer:volunteers(id, name, file_no)';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

/** Program lists beneficiaries and batches; with `volunteers` only the assessments of volunteers, for HR. */
export async function listAssessments(me: Membership, q: ListQuery, volunteers = false) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('assessments').select(ROW, { count: 'exact' }).eq('organization_id', org);
  query = volunteers ? query.not('volunteer_id', 'is', null) : query.is('volunteer_id', null);
  for (const k of ['template_id', 'beneficiary_id', 'batch_id', 'volunteer_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  if (f('for') === 'batch') query = query.not('batch_id', 'is', null);
  if (f('for') === 'beneficiary') query = query.not('beneficiary_id', 'is', null);
  if (q.q && volunteers) {
    const { data: v, error: e } = await supabase.from('volunteers').select('id').eq('organization_id', org).ilike('name', like(q.q)).limit(500);
    if (e) throw e;
    query = query.in('volunteer_id', v.map((r) => r.id));
  } else if (q.q) {
    const [b, x] = await Promise.all([
      supabase.from('beneficiaries').select('id').eq('organization_id', org).ilike('name', like(q.q)).limit(500),
      supabase.from('batches').select('id').eq('organization_id', org).ilike('name', like(q.q)).limit(200),
    ]);
    if (b.error) throw b.error;
    if (x.error) throw x.error;
    const parts = [b.data.length && `beneficiary_id.in.(${b.data.map((r) => r.id).join(',')})`, x.data.length && `batch_id.in.(${x.data.map((r) => r.id).join(',')})`].filter(Boolean);
    query = parts.length ? query.or(parts.join(',')) : query.eq('id', '00000000-0000-0000-0000-000000000000');
  }
  const r = q.ranges.on;
  if (r?.from) query = query.gte('assessed_on', r.from);
  if (r?.to) query = query.lte('assessed_on', r.to);
  const sort = q.sort ?? { key: 'assessed_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('created_at', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as AssessmentRow[], total: count ?? 0 };
}

export async function getAssessment(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const [a, answers] = await Promise.all([
    supabase.from('assessments').select(ROW).eq('organization_id', orgId).eq('id', id).maybeSingle(),
    supabase.from('assessment_answers').select('question_id, value').eq('assessment_id', id),
  ]);
  if (a.error) throw a.error;
  if (answers.error) throw answers.error;
  return a.data ? { assessment: a.data as unknown as AssessmentRow, answers: Object.fromEntries(answers.data.map((x) => [x.question_id, x.value])) as Record<string, unknown> } : null;
}
