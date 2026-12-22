'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkUnique, keyIsMade, must, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { rolePermissionsSchema, roleSchema, roleStatusSchema } from './schema';

const permission = 'admin.users';

/** Only a full-access admin changes roles, otherwise people could give themselves more. The database has the same rule. */
function fullAccessOnly(ctx: ActionContext) {
  if (!ctx.org.role.fullAccess) throw new ActionError('forbidden');
}
const done = () => revalidatePath('/admin', 'layout');

export const saveRoleAction = action({ permission, schema: roleSchema }, async ({ id, ...values }, ctx) => {
  fullAccessOnly(ctx);
  const res = id
    ? await ctx.supabase.from('roles').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('roles').insert(keyIsMade({ organization_id: ctx.orgId, ...values })).select('id').single();
  checkUnique(res, 'name');
  done();
  return { id: must(res).id };
});

export const setRoleStatusAction = action({ permission, schema: roleStatusSchema }, async ({ id, active }, ctx) => {
  fullAccessOnly(ctx);
  if (!active) {
    const people = await ctx.supabase.from('organization_members').select('id', { count: 'exact', head: true }).eq('organization_id', ctx.orgId).eq('role_id', id).eq('status', 'active');
    check(people);
    if (people.count) throw new ActionError('roleInUse');
  }
  must(await ctx.supabase.from('roles').update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return null;
});

export const saveRolePermissionsAction = action({ permission, schema: rolePermissionsSchema }, async ({ id, permissions }, ctx) => {
  fullAccessOnly(ctx);
  check(await ctx.supabase.rpc('save_role_permissions', { p_role: id, p_permissions: permissions }));
  done();
  return null;
});
