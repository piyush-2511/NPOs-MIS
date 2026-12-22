import 'server-only';
import { isInviteExpired } from '@/lib/auth/invites';
import { getPermissions } from '@/lib/authz/can';
import type { Membership } from '@/lib/org/active-org';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { supabaseServer } from '@/lib/supabase/server';
import { coversRole } from './rules';
import type { AccessInput } from './schema';

export type StaffRow = AccessInput & {
  id: string;
  name: string;
  email: string | null;
  username: string | null;
  roleName: string;
  fullAccess: boolean;
  active: boolean;
  isMe: boolean;
  /** False for yourself and for people with more access than you. */
  canEdit: boolean;
};
export type InvitationRow = { id: string; email: string; roleName: string; expiresAt: string; expired: boolean };
export type RoleOption = { id: string; name: string; description: string | null; fullAccess: boolean; permissions: string[] };
export type Option = { id: string; name: string; canGive: boolean };
export type StaffOptions = {
  roles: RoleOption[];
  /** Every module of the NGO; `canGive` is false when you don't have it yourself. */
  modules: { key: string; canGive: boolean }[];
  branches: Option[];
  departments: { id: string; name: string }[];
  canGiveAllBranches: boolean;
};

/** Usernames of staff without email. The table is closed to everyone but the server, so call this only after a permission check. */
export async function usernamesOf(orgId: string): Promise<Map<string, string>> {
  const { data, error } = await supabaseAdmin().from('username_logins').select('user_id, username').eq('organization_id', orgId);
  if (error) throw error;
  return new Map(data.map((u) => [u.user_id, String(u.username)]));
}

/** Everything the Users page shows. The page checks 'admin.users' first; the database rules apply as well. */
export async function staffPage(me: Membership): Promise<{ staff: StaffRow[]; invitations: InvitationRow[]; options: StaffOptions }> {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [members, emails, usernames, invitations, roles, modules, branches, departments, mine, permissions] = await Promise.all([
    supabase
      .from('organization_members')
      .select('id, user_id, role_id, all_branches, status, main_branch_id, department_id, profile:profiles!inner(full_name), role:roles!inner(name, full_access, role_permissions(permission)), member_modules(module), member_branches(branch_id)')
      .eq('organization_id', org),
    supabase.rpc('staff_emails', { p_org: org }),
    usernamesOf(org),
    supabase
      .from('invitations').select('id, email, role_id, expires_at')
      .eq('organization_id', org).is('accepted_at', null).is('cancelled_at', null).order('created_at', { ascending: false }),
    supabase.from('roles').select('id, name, description, full_access, active, role_permissions(permission)').eq('organization_id', org).order('name'),
    supabase.from('organization_modules').select('module, info:modules!inner(sort)').eq('organization_id', org),
    supabase.from('branches').select('id, name, active').eq('organization_id', org).order('name'),
    supabase.from('departments').select('id, name').eq('organization_id', org).eq('active', true).order('name'),
    supabase.from('organization_members').select('all_branches, member_branches(branch_id)').eq('id', me.memberId).single(),
    getPermissions(org),
  ]);
  for (const r of [members, emails, invitations, roles, modules, branches, departments, mine]) if (r.error) throw r.error;

  const access = { fullAccess: me.role.fullAccess, permissions };
  const emailOf = new Map(emails.data!.map((e) => [e.user_id, e.email]));
  const roleNames = new Map(roles.data!.map((r) => [r.id, r.name]));
  const seesAll = me.role.fullAccess || mine.data!.all_branches;
  const myBranches = new Set(mine.data!.member_branches.map((b) => b.branch_id));

  return {
    staff: members.data!
      .map((m): StaffRow => {
        const username = usernames.get(m.user_id) ?? null;
        const isMe = m.id === me.memberId;
        return {
          id: m.id,
          name: m.profile.full_name,
          username,
          email: username ? null : (emailOf.get(m.user_id) ?? null),
          roleId: m.role_id,
          roleName: m.role.name,
          fullAccess: m.role.full_access,
          modules: m.member_modules.map((x) => x.module),
          allBranches: m.all_branches,
          branchIds: m.member_branches.map((b) => b.branch_id),
          mainBranchId: m.main_branch_id,
          departmentId: m.department_id,
          active: m.status === 'active',
          isMe,
          canEdit: !isMe && coversRole(access, { fullAccess: m.role.full_access, permissions: m.role.role_permissions.map((p) => p.permission) }),
        };
      })
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)),
    invitations: invitations.data!.map((i) => ({
      id: i.id, email: String(i.email), roleName: roleNames.get(i.role_id) ?? '—', expiresAt: i.expires_at, expired: isInviteExpired(i.expires_at),
    })),
    options: {
      roles: roles.data!
        .map((r) => ({ id: r.id, name: r.name, description: r.description, fullAccess: r.full_access, active: r.active, permissions: r.role_permissions.map((p) => p.permission) }))
        .filter((r) => r.active && coversRole(access, r)),
      modules: modules.data!
        .sort((a, b) => a.info.sort - b.info.sort)
        .map((m) => ({ key: m.module, canGive: me.role.fullAccess || me.modules.includes(m.module) })),
      branches: branches.data!.filter((b) => b.active).map((b) => ({ id: b.id, name: b.name, canGive: seesAll || myBranches.has(b.id) })),
      departments: departments.data!,
      canGiveAllBranches: me.role.fullAccess,
    },
  };
}
