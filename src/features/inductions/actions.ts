'use server';

import { revalidatePath } from 'next/cache';
import { action, checkField, must } from '@/lib/actions/action';
import { setStep } from '@/features/employees/steps';
import { policiesSchema, rowSchema, startSchema, stepSchema } from '@/features/employees/schema';
import { listValues } from '@/lib/org/lists';
import { todayIST } from '@/lib/dates';

const permission = 'hr.employee.edit';
const done = () => revalidatePath('/hr', 'layout');

export const startInductionAction = action({ permission, schema: startSchema }, async (v, ctx) => {
  const res = await ctx.supabase.rpc('start_induction', { p_org: ctx.orgId, p_type: v.type_id, p_name: v.name, p_branch: v.branch_id, p_joined: v.joined_on });
  checkField(res);
  done();
  return must(res);
});

/** For the steps that save themselves in the staff file: ticks the step, or opens it again. */
export const stepAction = action({ permission, schema: stepSchema }, async ({ id, step, done: isDone }, ctx) => {
  await setStep(ctx, id, step, isDone);
  done();
  return true;
});

export const policiesAction = action({ permission, schema: policiesSchema }, async ({ id, policies }, ctx) => {
  const { staff_policy } = await listValues(ctx.orgId, ['staff_policy'], 'en');
  const known = staff_policy.filter((p) => policies.includes(p.id)).map((p) => p.id);
  const all = staff_policy.filter((p) => p.active).every((p) => known.includes(p.id));
  must(await ctx.supabase.from('inductions').update({ policies: known, policies_on: known.length ? todayIST() : null }).eq('employee_id', id).select('employee_id').maybeSingle());
  await setStep(ctx, id, 9, all);
  done();
  return true;
});

/** Gives the code. When something is still open, it says which step to go to instead. */
export const finishInductionAction = action({ permission, schema: rowSchema }, async ({ id }, ctx): Promise<{ code: string } | { step: number }> => {
  const res = await ctx.supabase.rpc('finish_induction', { p_employee: id });
  const e = res.error as { code?: string; details?: string | null } | null;
  const step = /^step_(\d)$/.exec(e?.details ?? '')?.[1];
  if (step) return { step: Number(step) };
  if (e?.code === '22023') {
    // A needed field of the main form is empty: it is on the first page or on the second.
    const { data } = await ctx.supabase.from('form_fields').select('section:form_sections!inner(key, entity)').eq('organization_id', ctx.orgId).eq('section.entity', 'employee').eq('key', e.details ?? '').maybeSingle();
    return { step: !data || data.section.key === 'personal_details' ? 1 : 2 };
  }
  checkField(res);
  done();
  return { code: must(res) };
});

export const deleteInductionAction = action({ permission, schema: rowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('employees').delete().eq('id', id).eq('organization_id', ctx.orgId).is('code', null).select('id').maybeSingle());
  done();
  return true;
});
