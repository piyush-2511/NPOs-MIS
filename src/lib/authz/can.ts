import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { supabaseServer } from '@/lib/supabase/server';
import { getActiveOrg, listMyOrgs } from '@/lib/org/active-org';
import { effectivePermissions } from './effective';
import { hasPermission } from './permissions';

/** The modules that are switched on for an NGO. */
export const orgModules = cache(async (orgId: string): Promise<string[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_modules').select('module').eq('organization_id', orgId);
  if (error) throw error;
  return data.map((m) => m.module);
});

/** Permission keys the current user holds in an NGO. Cached per request. */
export const getPermissions = cache(async (orgId: string): Promise<string[]> => {
  const member = (await listMyOrgs()).find((m) => m.organization.id === orgId);
  if (!member) return [];
  const supabase = await supabaseServer();
  const [modules, catalogue] = await Promise.all([
    orgModules(orgId),
    supabase.from('permissions').select('key, module').order('sort'),
  ]);
  if (catalogue.error) throw catalogue.error;
  return effectivePermissions({
    fullAccess: member.role.fullAccess,
    rolePermissions: member.role.permissions,
    personModules: member.modules,
    orgModules: modules,
    catalogue: catalogue.data,
  });
});

/** Server check against the active organisation. */
export async function can(perm: string): Promise<boolean> {
  const active = await getActiveOrg();
  if (!active) return false;
  return hasPermission(await getPermissions(active.organization.id), perm);
}

/**
 * Page guard: without the permission (or any one of them), the person sees the "not switched on for you" page. Returns the active
 * membership so the page can use it. RLS enforces the same rule in the database.
 */
export async function requirePermission(perm: string, ...others: string[]) {
  const active = await getActiveOrg();
  const mine = active ? await getPermissions(active.organization.id) : [];
  if (!active || ![perm, ...others].some((p) => hasPermission(mine, p))) redirect(`/no-access?module=${perm.split('.')[0]}`);
  return active;
}

/** Page guard for pages that need no permission, only a module of the NGO, such as claiming an expense. */
export async function requireOrgModule(module_: string) {
  const active = await getActiveOrg();
  if (!active || !(await orgModules(active.organization.id)).includes(module_)) redirect(`/no-access?module=${module_}`);
  return active;
}
