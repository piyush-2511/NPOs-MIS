'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { scoreAnswers, toolMax, validateTool, type Question } from '@/lib/program/assessment-score';
import type { Json } from '@/lib/legacy/database.types';
import { recordSchema, toolSchema } from './schema';

const MODULE = 'program';

/** Save a tool. Changing questions of a tool that already has records bumps its version (old records keep theirs). */
export const saveToolAction = action({ permission: 'program.assessments.tools', module: MODULE, schema: toolSchema }, async (input, ctx) => {
  const qs = input.questions as Question[];
  const errs = validateTool(qs);
  if (errs.length) throw new ActionError('invalid', undefined, { questions: 'toolInvalid' });
  const values = {
    name: input.name,
    description: input.description || null,
    program_id: input.programId || null,
    higher_is_better: input.higherIsBetter,
    active: input.active,
    questions: qs as unknown as Json,
    max_score: toolMax(qs),
  };
  if (input.toolId) {
    const { data: old } = await ctx.supabase.from('assessment_tools').select('questions, version').eq('id', input.toolId).maybeSingle();
    const { count } = await ctx.supabase.from('assessments').select('id', { count: 'exact', head: true }).eq('tool_id', input.toolId);
    const changed = JSON.stringify(old?.questions) !== JSON.stringify(qs);
    check(await ctx.supabase.from('assessment_tools').update({ ...values, version: (old?.version ?? 1) + (changed && (count ?? 0) > 0 ? 1 : 0) }).eq('id', input.toolId).eq('organization_id', ctx.orgId));
  } else check(await ctx.supabase.from('assessment_tools').insert({ organization_id: ctx.orgId, ...values }));
  revalidatePath('/program/assessments/tools');
  revalidatePath('/program/assessments');
  return null;
});

/** Record an assessment; the score is computed here from the tool, never trusted from the browser. */
export const recordAssessmentAction = action({ permission: 'program.assessments.record', module: MODULE, schema: recordSchema }, async (input, ctx) => {
  const { data: tool } = await ctx.supabase.from('assessment_tools').select('questions, version, active, program_id').eq('id', input.toolId).eq('organization_id', ctx.orgId).maybeSingle();
  if (!tool || !tool.active) throw new ActionError('notFound');
  const qs = (tool.questions ?? []) as unknown as Question[];
  const r = scoreAnswers(qs, input.answers);
  if (r.missing.length) throw new ActionError('invalid', undefined, { answers: 'answersMissing' });
  const keep = Object.fromEntries(qs.map((q) => [q.key, input.answers[q.key] ?? null]));
  const row = must(
    await ctx.supabase
      .from('assessments')
      .insert({
        organization_id: ctx.orgId,
        tool_id: input.toolId,
        tool_version: tool.version,
        beneficiary_id: input.beneficiaryId,
        program_id: input.programId || tool.program_id || null,
        stage: input.stage,
        assessed_on: input.assessedOn,
        answers: keep as Json,
        score: r.score,
        score_pct: r.pct,
        notes: input.notes || null,
        assessed_by: ctx.user.id,
      })
      .select('id')
      .single(),
  );
  revalidatePath('/program/assessments');
  revalidatePath(`/program/beneficiaries/${input.beneficiaryId}`);
  return { id: row.id, pct: r.pct };
});
