import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';

export type RoleRow = { id: string; name: string; description: string | null; fullAccess: boolean; active: boolean; people: number; permissions: string[] };
export type PermissionGroup = { module: string; permissions: { key: string; name: string }[] };

export async function listRoles(me: Membership): Promise<RoleRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('roles')
    .select('id, name, description, full_access, active, role_permissions(permission), people:organization_members(status)')
    .eq('organization_id', me.organization.id)
    .order('full_access', { ascending: false }).order('active', { ascending: false }).order('name');
  if (error) throw error;
  return data.map((r) => ({
    id: r.id, name: r.name, description: r.description, fullAccess: r.full_access, active: r.active,
    people: r.people.filter((p) => p.status === 'active').length, permissions: r.role_permissions.map((p) => p.permission),
  }));
}

/** Every permission of the app, grouped by module in menu order. Modules add theirs when they are built. */
export async function permissionGroups(): Promise<PermissionGroup[]> {
  const supabase = await supabaseServer();
  const [modules, permissions] = await Promise.all([
    supabase.from('modules').select('key').order('sort'),
    supabase.from('permissions').select('key, name, module').order('sort'),
  ]);
  if (modules.error) throw modules.error;
  if (permissions.error) throw permissions.error;
  return modules.data
    .map((m) => ({ module: m.key, permissions: permissions.data.filter((p) => p.module === m.key).map(({ key, name }) => ({ key, name })) }))
    .filter((g) => g.permissions.length > 0);
}
