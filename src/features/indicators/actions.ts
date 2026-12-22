'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { periodOf, recentPeriods } from '@/lib/program/indicators';
import { todayIST } from '@/lib/dates';
import type { Json } from '@/lib/legacy/database.types';
import { computeIndicator } from './compute';
import { computeSchema, indicatorSchema, milestoneSchema, valueSchema } from './schema';

const MODULE = 'program';
const refresh = () => {
  revalidatePath('/program/indicators');
  revalidatePath('/program/milestones');
  revalidatePath('/program/overview');
};

export const saveIndicatorAction = action({ permission: 'program.indicators.manage', module: MODULE, schema: indicatorSchema }, async (input, ctx) => {
  if ((input.source === 'assessment_avg' || input.source === 'assessment_improved_pct') && !input.toolId) throw new ActionError('invalid', undefined, { toolId: 'toolRequired' });
  const values = {
    program_id: input.programId,
    code: input.code,
    name: input.name,
    level: input.level,
    unit: (input.source === 'assessment_avg' || input.source === 'assessment_improved_pct' ? 'percent' : input.unit) as 'number' | 'percent' | 'currency',
    direction: input.direction,
    baseline: input.baseline,
    target: input.target,
    target_date: input.targetDate || null,
    frequency: input.frequency,
    source: input.source,
    source_config: { ...(input.serviceId ? { service_id: input.serviceId } : {}), ...(input.toolId ? { tool_id: input.toolId } : {}) } as Json,
    disaggregate_by_sex: input.disaggregateBySex,
    means_of_verification: input.meansOfVerification || null,
  };
  if (input.indicatorId) check(await ctx.supabase.from('indicators').update(values).eq('id', input.indicatorId).eq('organization_id', ctx.orgId));
  else check(await ctx.supabase.from('indicators').insert({ organization_id: ctx.orgId, ...values }));
  refresh();
  return null;
});

/** Type a value for the period containing a date (manual indicators, or a correction of a computed one). */
export const saveValueAction = action({ permission: 'program.indicators.manage', module: MODULE, schema: valueSchema }, async (input, ctx) => {
  const { data: ind } = await ctx.supabase.from('indicators').select('frequency').eq('id', input.indicatorId).maybeSingle();
  if (!ind) throw new ActionError('notFound');
  const p = periodOf(ind.frequency, input.periodDate);
  check(
    await ctx.supabase.from('indicator_values').upsert(
      {
        organization_id: ctx.orgId,
        indicator_id: input.indicatorId,
        period_key: p.key,
        period_start: p.start,
        period_end: p.end,
        value: input.value,
        value_female: input.valueFemale ?? null,
        value_male: input.valueMale ?? null,
        origin: 'manual',
        note: input.note || null,
        entered_by: ctx.user.id,
      },
      { onConflict: 'indicator_id,period_key' },
    ),
  );
  refresh();
  return { period: p.key };
});

/** Recompute the last N periods of a data-driven indicator from program records. Manual entries are not overwritten. */
export const computeIndicatorAction = action({ permission: 'program.indicators.manage', module: MODULE, schema: computeSchema }, async (input, ctx) => {
  const { data: ind } = await ctx.supabase.from('indicators').select('program_id, source, source_config, frequency').eq('id', input.indicatorId).maybeSingle();
  if (!ind) throw new ActionError('notFound');
  if (ind.source === 'manual') throw new ActionError('manualIndicator');
  const { data: manual } = await ctx.supabase.from('indicator_values').select('period_key').eq('indicator_id', input.indicatorId).eq('origin', 'manual');
  const skip = new Set((manual ?? []).map((m) => m.period_key));
  let n = 0;
  for (const p of recentPeriods(ind.frequency, todayIST(), input.periods)) {
    if (skip.has(p.key)) continue;
    const v = await computeIndicator(ctx.supabase, ctx.orgId, { program_id: ind.program_id, source: ind.source, source_config: (ind.source_config ?? {}) as { service_id?: string; tool_id?: string } }, p.start, p.end);
    if (!v) continue;
    check(
      await ctx.supabase.from('indicator_values').upsert(
        { organization_id: ctx.orgId, indicator_id: input.indicatorId, period_key: p.key, period_start: p.start, period_end: p.end, value: v.value, value_female: v.female, value_male: v.male, origin: 'computed', entered_by: ctx.user.id },
        { onConflict: 'indicator_id,period_key' },
      ),
    );
    n++;
  }
  refresh();
  return { periods: n };
});

export const saveMilestoneAction = action({ permission: 'program.indicators.manage', module: MODULE, schema: milestoneSchema }, async (input, ctx) => {
  const values = {
    program_id: input.programId,
    title: input.title,
    description: input.description || null,
    due_date: input.dueDate,
    owner_member_id: input.ownerMemberId || null,
    indicator_id: input.indicatorId || null,
    status: input.status,
    achieved_on: input.achievedOn || null,
    progress_note: input.progressNote || null,
  };
  if (input.milestoneId) check(await ctx.supabase.from('milestones').update(values).eq('id', input.milestoneId).eq('organization_id', ctx.orgId));
  else must(await ctx.supabase.from('milestones').insert({ organization_id: ctx.orgId, ...values }).select('id').single());
  refresh();
  return null;
});
