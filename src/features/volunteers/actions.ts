'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, must, numberIsMade } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { loadFlexForm } from '@/lib/forms/flex';
import { flexCheck, mergeFlex, savedValues } from '@/lib/forms/flex-save';
import { checkFlex, shownSections, splitFlex } from '@/lib/forms/flex-values';
import { activitySchema, assignSchema, hoursSchema, unassignSchema, volunteerSchema } from './schema';

const permission = 'hr.volunteer.edit';
const done = () => revalidatePath('/hr', 'layout');

export const saveVolunteerAction = action({ permission, schema: volunteerSchema }, async ({ id, type_id, values }, ctx) => {
  const old = id ? must(await ctx.supabase.from('volunteers').select('*').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle()) : null;
  const form = await loadFlexForm(ctx.orgId, 'volunteer', 'en');
  const all = form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields);
  const fields = shownSections(form, 'main', type_id).flatMap((s) => s.fields);
  const oldData = (old?.data ?? {}) as Record<string, unknown>;
  const { values: ok, errors } = checkFlex(fields, values, savedValues(all, old, oldData));
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  const { core, data } = splitFlex(fields, ok);
  const row = { type_id, data: mergeFlex(fields, oldData, data), ...(core as { name: string; registered_on: string; status_id: string; branch_id: string; phone?: string | null; email?: string | null }) };
  const res = old ? await ctx.supabase.from('volunteers').update(row).eq('id', old.id).select('id').maybeSingle() : await ctx.supabase.from('volunteers').insert(numberIsMade({ organization_id: ctx.orgId, ...row })).select('id').single();
  if (res.error?.code === 'P0001') checkField(res);
  flexCheck(res, all.map((f) => f.key));
  done();
  return must(res).id;
});

export const saveActivityAction = action({ permission, schema: activitySchema }, async ({ id, skills, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('volunteer_activities').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('volunteer_activities').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkField(res);
  const activity_id = must(res).id;
  // Saved first and the rest removed after it, so a failure never leaves the activity without its skills.
  if (skills.length) check(await ctx.supabase.from('volunteer_activity_skills').upsert(skills.map((s) => ({ organization_id: ctx.orgId, activity_id, ...s })), { onConflict: 'activity_id,skill_id' }));
  let old = ctx.supabase.from('volunteer_activity_skills').delete().eq('activity_id', activity_id);
  if (skills.length) old = old.not('skill_id', 'in', `(${skills.map((s) => s.skill_id).join(',')})`);
  check(await old);
  done();
  return activity_id;
});

export const assignVolunteersAction = action({ permission, schema: assignSchema }, async ({ activity_id, volunteer_ids }, ctx) => {
  check(await ctx.supabase.from('volunteer_assignments').upsert(volunteer_ids.map((volunteer_id) => ({ organization_id: ctx.orgId, activity_id, volunteer_id })), { onConflict: 'activity_id,volunteer_id', ignoreDuplicates: true }));
  done();
  return true;
});
export const saveHoursAction = action({ permission, schema: hoursSchema }, async ({ activity_id, volunteer_id, hours }, ctx) => {
  must(await ctx.supabase.from('volunteer_assignments').update({ hours }).eq('activity_id', activity_id).eq('volunteer_id', volunteer_id).select('volunteer_id').maybeSingle());
  done();
  return true;
});
export const unassignAction = action({ permission, schema: unassignSchema }, async ({ activity_id, volunteer_id }, ctx) => {
  must(await ctx.supabase.from('volunteer_assignments').delete().eq('activity_id', activity_id).eq('volunteer_id', volunteer_id).select('volunteer_id').maybeSingle());
  done();
  return true;
});
