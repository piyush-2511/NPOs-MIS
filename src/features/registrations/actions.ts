'use server';

import { revalidatePath } from 'next/cache';
import { action, checkField, checkUnique, must } from '@/lib/actions/action';
import { registrationRowSchema, registrationSchema } from './schema';

const done = () => revalidatePath('/governance', 'layout');

export const saveRegistrationAction = action({ permission: 'governance.compliance.edit', schema: registrationSchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('registrations').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('registrations').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  if (res.error?.code === 'P0001') checkField(res);
  checkUnique(res, 'valid_from', 'registrationTwice');
  must(res);
  done();
  return true;
});
export const deleteRegistrationAction = action({ permission: 'governance.compliance.edit', schema: registrationRowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('registrations').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});
