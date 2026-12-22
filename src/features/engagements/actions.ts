'use server';

import { revalidatePath } from 'next/cache';
import { action, checkField, must } from '@/lib/actions/action';
import { engagementSchema } from './schema';

/** Saves one contact with a donor, or the same one for many donors in one go. Returns how many. */
export const saveEngagementAction = action({ permission: 'fundraising.engagement', schema: engagementSchema }, async ({ id, donor_id, ...v }, ctx) => {
  if (id) {
    const res = await ctx.supabase.from('donor_engagements').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    checkField(res);
    must(res);
  } else checkField(await ctx.supabase.from('donor_engagements').insert([...new Set(donor_id)].map((d) => ({ organization_id: ctx.orgId, donor_id: d, ...v }))));
  revalidatePath('/fundraising', 'layout');
  return id ? 1 : donor_id.length;
});
