'use server';

import { revalidatePath } from 'next/cache';
import { action, checkUnique, must } from '@/lib/actions/action';
import { categorySchema, settingsSchema, sourceSchema } from './schema';

const permission = 'finance.setup';

export const saveCategoryAction = action({ permission, schema: categorySchema }, async ({ id, kind, active, ...values }, ctx) => {
  const travel = kind === 'expense' && values.travel;
  const res = id
    ? await ctx.supabase.from('finance_categories').update({ ...values, travel, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('finance_categories').insert({ organization_id: ctx.orgId, kind, ...values, travel }).select('id').single();
  checkUnique(res, 'label');
  must(res);
  revalidatePath('/finance', 'layout');
  return null;
});

export const saveSourceAction = action({ permission, schema: sourceSchema }, async ({ id, active, ...values }, ctx) => {
  const res = id
    ? await ctx.supabase.from('payment_sources').update({ ...values, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('payment_sources').insert({ organization_id: ctx.orgId, ...values }).select('id').single();
  checkUnique(res, 'label');
  must(res);
  revalidatePath('/finance', 'layout');
  return null;
});

export const saveSettingsAction = action({ permission, schema: settingsSchema }, async (values, ctx) => {
  must(await ctx.supabase.from('finance_settings').update(values).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  revalidatePath('/', 'layout');
  return null;
});
