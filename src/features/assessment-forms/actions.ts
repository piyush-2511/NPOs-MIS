'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { hasPermission } from '@/lib/authz/permissions';
import { ActionError } from '@/lib/actions/errors';
import type { Json } from '@/lib/supabase/database.types';
import { assessmentSchema, questionSchema, templateSchema, versionSchema } from './schema';

export const saveTemplateAction = action({ permission: 'program.assessment.tools', schema: templateSchema }, async ({ id, applies_to, active, ...v }, ctx) => {
  if (id) {
    must(await ctx.supabase.from('assessment_templates').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
    revalidatePath('/program/assessments/tools', 'layout');
    return id;
  }
  const res = await ctx.supabase.from('assessment_templates').insert({ organization_id: ctx.orgId, applies_to, ...v }).select('id').single();
  check(res);
  revalidatePath('/program/assessments/tools');
  return res.data!.id;
});

/**
 * A new version: the same form with its questions, to change a form that has been used. The old version is switched off,
 * so new assessments use the new one, while the old answers stay with the questions they answered.
 */
export const newVersionAction = action({ permission: 'program.assessment.tools', schema: versionSchema }, async ({ id }, ctx) => {
  const old = must(await ctx.supabase.from('assessment_templates').select('name, applies_to, description').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle());
  const top = must(await ctx.supabase.from('assessment_templates').select('version').eq('organization_id', ctx.orgId).eq('name', old.name).order('version', { ascending: false }).limit(1).maybeSingle());
  const created = await ctx.supabase.from('assessment_templates').insert({ organization_id: ctx.orgId, name: old.name, applies_to: old.applies_to, description: old.description, version: top.version + 1 }).select('id').single();
  check(created);
  const questions = await ctx.supabase.from('assessment_questions').select('label, label_hi, kind, list_id, required, sort').eq('template_id', id).eq('active', true);
  check(questions);
  if (questions.data!.length) {
    check(await ctx.supabase.from('assessment_questions').insert(questions.data!.map((q) => ({ ...q, organization_id: ctx.orgId, template_id: created.data!.id }))));
  }
  check(await ctx.supabase.from('assessment_templates').update({ active: false }).eq('id', id));
  revalidatePath('/program/assessments/tools', 'layout');
  return created.data!.id;
});

export const saveQuestionAction = action({ permission: 'program.assessment.tools', schema: questionSchema }, async ({ id, template_id, kind, list_id, active, ...v }, ctx) => {
  if (id) must(await ctx.supabase.from('assessment_questions').update({ ...v, active }).eq('id', id).eq('template_id', template_id).select('id').maybeSingle());
  else check(await ctx.supabase.from('assessment_questions').insert({ organization_id: ctx.orgId, template_id, kind, list_id, ...v }));
  revalidatePath(`/program/assessments/tools/${template_id}`);
  return true;
});

type PgError = { code?: string; hint?: string | null; details?: string | null };

export const saveAssessmentAction = action({ schema: assessmentSchema }, async (v, ctx) => {
  // Volunteers are assessed by HR, everyone else by Program. The database checks which form it is.
  if (!['program.assessment.add', 'hr.volunteer.edit'].some((p) => hasPermission(ctx.permissions, p))) throw new ActionError('forbidden');
  // Every argument is sent, empty ones as null, so the database finds the function.
  const args = {
    p_id: v.id ?? null, p_template: v.template_id ?? null,
    p_beneficiary: v.for === 'beneficiary' ? (v.who ?? null) : null, p_batch: v.for === 'batch' ? (v.who ?? null) : null, p_volunteer: v.for === 'volunteer' ? (v.who ?? null) : null,
    p_on: v.assessed_on, p_note: v.note ?? null, p_answers: v.answers,
  };
  const res = await ctx.supabase.rpc('save_assessment', args as unknown as { p_answers: Json; p_batch: string; p_beneficiary: string; p_volunteer: string; p_id: string; p_note: string; p_on: string; p_template: string });
  // A wrong answer is shown under its question.
  const e = res.error as PgError | null;
  if (e?.code === 'P0001' && e.details && e.hint) throw new ActionError('invalid', undefined, { [`a_${e.details}`]: e.hint });
  check(res);
  revalidatePath('/program/assessments', 'layout');
  revalidatePath('/hr', 'layout');
  return res.data as unknown as string;
});
