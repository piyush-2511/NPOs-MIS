'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkUnique, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { branchSchema, departmentSchema, organisationSchema, statusSchema } from './schema';

/** Names of branches and of the NGO show in the menu and top bar of every page. */
const everywhere = () => revalidatePath('/', 'layout');

export const saveOrganisationAction = action({ permission: 'admin.organization', schema: organisationSchema }, async ({ name, short_name, country, ...details }, ctx) => {
  must(await ctx.supabase.from('organization_details').update({ ...details, country: country ?? 'India' }).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  must(await ctx.supabase.from('organizations').update({ name, short_name }).eq('id', ctx.orgId).select('id').maybeSingle());
  everywhere();
  return null;
});

export const saveBranchAction = action({ permission: 'admin.branches', schema: branchSchema }, async ({ id, ...values }, ctx) => {
  const res = id
    ? await ctx.supabase.from('branches').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('branches').insert({ organization_id: ctx.orgId, ...values }).select('id').single();
  // The database stops a chain of branches that comes back to itself.
  if (res.error?.code === '22023') throw new ActionError('invalid', undefined, { reports_to: 'branchLoop' });
  checkUnique(res, 'code', 'codeTaken');
  must(res);
  everywhere();
  return null;
});

export const setBranchStatusAction = action({ permission: 'admin.branches', schema: statusSchema }, async ({ id, active }, ctx) => {
  if (!active) {
    const others = await ctx.supabase.from('branches').select('id', { count: 'exact', head: true }).eq('organization_id', ctx.orgId).eq('active', true).neq('id', id);
    check(others);
    if (!others.count) throw new ActionError('keepOneBranch');
  }
  must(await ctx.supabase.from('branches').update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  everywhere();
  return null;
});

export const saveDepartmentAction = action({ permission: 'admin.branches', schema: departmentSchema }, async ({ id, name }, ctx) => {
  const res = id
    ? await ctx.supabase.from('departments').update({ name }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('departments').insert({ organization_id: ctx.orgId, name }).select('id').single();
  checkUnique(res, 'name');
  must(res);
  revalidatePath('/admin/departments');
  return null;
});

export const setDepartmentStatusAction = action({ permission: 'admin.branches', schema: statusSchema }, async ({ id, active }, ctx) => {
  must(await ctx.supabase.from('departments').update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/admin/departments');
  return null;
});
