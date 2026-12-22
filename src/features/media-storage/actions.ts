'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { id } from '@/lib/forms/zod';
import { deleteFiles } from './purge';

const settingsSchema = z.object({ warn_percent: z.coerce.number({ message: 'numberInvalid' }).int('numberInvalid').min(10, 'numberRange').max(94, 'numberRange'), trash_days: z.coerce.number({ message: 'numberInvalid' }).int('numberInvalid').min(7, 'numberRange').max(180, 'numberRange') });
export const saveStorageSettingsAction = action({ permission: 'marketing.storage', schema: settingsSchema }, async (v, ctx) => {
  must(await ctx.supabase.from('storage_settings').update(v).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  revalidatePath('/marketing', 'layout');
  return true;
});

/** Deletes photos from the trash for good, without waiting for the nightly job. */
export const deleteForeverAction = action({ permission: 'marketing.storage', schema: z.object({ ids: z.array(id).min(1).max(200) }) }, async ({ ids }, ctx) => {
  const files = must(await ctx.supabase.rpc('delete_trashed_photos', { p_org: ctx.orgId, p_ids: ids }));
  if (!files.length) throw new ActionError('photosChanged');
  const { photos } = await deleteFiles(files);
  revalidatePath('/marketing', 'layout');
  return photos;
});
