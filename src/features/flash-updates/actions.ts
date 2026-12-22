'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, check, must } from '@/lib/actions/action';
import { flashStatusSchema, flashUpdateSchema } from './schema';

const permission = 'admin.flash_updates';

export const saveFlashUpdateAction = action({ permission, schema: flashUpdateSchema }, async ({ id, ...values }, ctx) => {
  if (id) must(await ctx.supabase.from('flash_updates').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  else check(await ctx.supabase.from('flash_updates').insert({ organization_id: ctx.orgId, ...values }));
  revalidatePath('/', 'layout');
  return null;
});

export const setFlashUpdateStatusAction = action({ permission, schema: flashStatusSchema }, async ({ id, active }, ctx) => {
  must(await ctx.supabase.from('flash_updates').update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/', 'layout');
  return null;
});

/** Called when a person opens the updates icon. Anyone may mark their own updates as seen. */
export const readFlashUpdatesAction = action({ schema: z.object({}) }, async (_, ctx) => {
  check(await ctx.supabase.rpc('read_flash_updates', { p_org: ctx.orgId }));
  return null;
});
