'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, check, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { date, id, optional } from '@/lib/forms/zod';

const linkSchema = z.object({ donor_id: id, who: id.or(z.literal('')).refine((v) => v, 'required'), since: date, note: optional(500) });

export const linkBeneficiaryAction = action({ permission: 'fundraising.donor.edit', schema: linkSchema }, async ({ who, ...v }, ctx) => {
  const res = await ctx.supabase.from('donor_beneficiaries').insert({ organization_id: ctx.orgId, beneficiary_id: who, ...v });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { who: 'alreadyLinked' });
  check(res);
  revalidatePath('/fundraising', 'layout');
  return true;
});

export const unlinkBeneficiaryAction = action({ permission: 'fundraising.donor.edit', schema: z.object({ donor_id: id, beneficiary_id: id }) }, async (v, ctx) => {
  must(await ctx.supabase.from('donor_beneficiaries').delete().eq('donor_id', v.donor_id).eq('beneficiary_id', v.beneficiary_id).eq('organization_id', ctx.orgId).select('donor_id').maybeSingle());
  revalidatePath('/fundraising', 'layout');
  return true;
});
