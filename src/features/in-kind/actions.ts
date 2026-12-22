'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, must } from '@/lib/actions/action';
import { cancelGiftSchema, inKindSchema } from './schema';

const done = () => revalidatePath('/fundraising', 'layout');

export const saveInKindAction = action({ permission: 'fundraising.donation.add', schema: inKindSchema }, async ({ id, donor_id, ...v }, ctx) => {
  const res = id
    ? await ctx.supabase.from('in_kind_donations').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('in_kind_donations').insert({ organization_id: ctx.orgId, donor_id, ...v }).select('id').single();
  checkField(res);
  done();
  return must(res).id;
});

export const cancelInKindAction = action({ permission: 'fundraising.donation.status', schema: cancelGiftSchema }, async ({ id, reason }, ctx) => {
  check(await ctx.supabase.rpc('cancel_in_kind', { p_gift: id, p_reason: reason }));
  done();
  return true;
});
