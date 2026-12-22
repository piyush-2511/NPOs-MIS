'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { externalSchema } from './schema';

export const saveExternalAction = action({ permission: 'program.external.edit', schema: externalSchema }, async ({ id, ...v }, ctx) => {
  if (id) must(await ctx.supabase.from('external_programs').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  else check(await ctx.supabase.from('external_programs').insert({ organization_id: ctx.orgId, ...v }));
  revalidatePath('/program/external-programs', 'layout');
  return true;
});
