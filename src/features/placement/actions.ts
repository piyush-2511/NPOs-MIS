'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { candidateSchema, opportunitySchema, recruiterSchema, removeSkillSchema, skillSchema } from './schema';

type PgError = { code?: string; hint?: string | null; details?: string | null };

/** A code used twice, or a list choice the database refused, is shown under its box. */
function fieldCheck(res: { error: PgError | null }) {
  const e = res.error;
  if (e?.code === '23505') throw new ActionError('invalid', undefined, { code: 'codeTaken' });
  if (e?.code === 'P0001' && e.details && e.hint) throw new ActionError('invalid', undefined, { [e.details]: e.hint });
  check(res as never);
}

export const saveRecruiterAction = action({ permission: 'program.placement.edit', schema: recruiterSchema }, async ({ id, active, ...v }, ctx) => {
  if (id) {
    const res = await ctx.supabase.from('recruiters').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    fieldCheck(res);
    if (!res.data) throw new ActionError('notFound');
  } else fieldCheck(await ctx.supabase.from('recruiters').insert({ organization_id: ctx.orgId, ...v }));
  revalidatePath('/program/placement', 'layout');
  return true;
});

export const saveOpportunityAction = action({ permission: 'program.placement.edit', schema: opportunitySchema }, async ({ id, ...v }, ctx) => {
  if (id) {
    const res = await ctx.supabase.from('job_opportunities').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    fieldCheck(res);
    if (!res.data) throw new ActionError('notFound');
    revalidatePath('/program/placement', 'layout');
    return id;
  }
  const res = await ctx.supabase.from('job_opportunities').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  fieldCheck(res);
  revalidatePath('/program/placement', 'layout');
  return res.data!.id;
});

export const addSkillAction = action({ permission: 'program.placement.edit', schema: skillSchema }, async (v, ctx) => {
  const res = await ctx.supabase.from('job_opportunity_skills').insert({ organization_id: ctx.orgId, ...v });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { skill_id: 'skillTwice' });
  fieldCheck(res);
  revalidatePath(`/program/placement/opportunities/${v.opportunity_id}`);
  return true;
});

export const removeSkillAction = action({ permission: 'program.placement.edit', schema: removeSkillSchema }, async ({ id }, ctx) => {
  const row = must(await ctx.supabase.from('job_opportunity_skills').delete().eq('id', id).eq('organization_id', ctx.orgId).select('opportunity_id').maybeSingle());
  revalidatePath(`/program/placement/opportunities/${row.opportunity_id}`);
  return true;
});

/** A beneficiary put forward for a job, and how it went: selection, offer, joining date and pay. */
export const saveCandidateAction = action({ permission: 'program.placement.edit', schema: candidateSchema }, async ({ id, opportunity_id, who, ...v }, ctx) => {
  if (id) fieldCheck(await ctx.supabase.from('placements').update(v).eq('id', id).eq('opportunity_id', opportunity_id).select('id').maybeSingle());
  else {
    const res = await ctx.supabase.from('placements').insert({ organization_id: ctx.orgId, opportunity_id, beneficiary_id: who!, ...v });
    if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { who: 'alreadyCandidate' });
    fieldCheck(res);
  }
  revalidatePath(`/program/placement/opportunities/${opportunity_id}`);
  return true;
});
