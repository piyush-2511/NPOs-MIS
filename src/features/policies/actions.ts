'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, checkUnique, must } from '@/lib/actions/action';
import { policyPeople } from './queries';
import { acceptSchema, declarationsSchema, policyRowSchema, policySchema } from './schema';

const done = () => {
  revalidatePath('/governance', 'layout');
  revalidatePath('/policies');
};

export const savePolicyAction = action({ permission: 'governance.policy.edit', schema: policySchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('policies').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('policies').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  if (res.error?.code === 'P0001') checkField(res);
  checkUnique(res, 'title');
  must(res);
  done();
  return true;
});

/** Who should accept a policy, for the window with the names. */
export const policyPeopleAction = action({ permission: 'governance.view', schema: policyRowSchema }, async ({ id }, ctx) => policyPeople(ctx.orgId, id));

export const saveDeclarationsAction = action({ permission: 'governance.policy.edit', schema: declarationsSchema }, async ({ id, board, on }, ctx) => {
  checkField(await ctx.supabase.rpc('set_declarations', { p_policy: id, p_board: board, p_on: on }));
  done();
  return true;
});

/** The signed-in person accepts the text that was on the screen. */
export const acceptPolicyAction = action({ schema: acceptSchema }, async ({ id, version }, ctx) => {
  check(await ctx.supabase.rpc('accept_policy', { p_policy: id, p_version: version }));
  done();
  return true;
});
