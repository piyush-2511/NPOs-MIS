'use server';

import { revalidatePath } from 'next/cache';
import { action, checkUnique, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { hasPermission } from '@/lib/authz/permissions';
import { programSchema } from './schema';

export const saveProgramAction = action({ schema: programSchema }, async ({ id, ...values }, ctx) => {
  if (!hasPermission(ctx.permissions, 'program.program.edit') && !hasPermission(ctx.permissions, 'finance.budget')) throw new ActionError('forbidden');
  const res = id
    ? await ctx.supabase.from('programs').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('programs').insert({ organization_id: ctx.orgId, ...values }).select('id').single();
  checkUnique(res, 'name');
  const saved = must(res);
  revalidatePath('/', 'layout');
  return saved.id;
});
