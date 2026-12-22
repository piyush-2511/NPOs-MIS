'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { campMemberSchema, campSchema, removeCampMemberSchema } from './schema';

export const saveCampAction = action({ permission: 'program.camp.edit', schema: campSchema }, async ({ id, ...v }, ctx) => {
  let saved = id;
  if (id) must(await ctx.supabase.from('camps').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  else {
    const res = await ctx.supabase.from('camps').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
    check(res);
    saved = res.data!.id;
  }
  revalidatePath('/program/camps', 'layout');
  return saved!;
});

export const addCampMemberAction = action({ permission: 'program.camp.edit', schema: campMemberSchema }, async ({ camp_id, who }, ctx) => {
  const res = await ctx.supabase.from('camp_members').insert({ organization_id: ctx.orgId, camp_id, beneficiary_id: who });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { who: 'alreadyInCamp' });
  check(res);
  revalidatePath(`/program/camps/${camp_id}`);
  return true;
});

export const removeCampMemberAction = action({ permission: 'program.camp.edit', schema: removeCampMemberSchema }, async ({ camp_id, beneficiary_id }, ctx) => {
  must(await ctx.supabase.from('camp_members').delete().eq('camp_id', camp_id).eq('beneficiary_id', beneficiary_id).eq('organization_id', ctx.orgId).select('camp_id').maybeSingle());
  revalidatePath(`/program/camps/${camp_id}`);
  return true;
});
