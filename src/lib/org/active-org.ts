import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { serverEnv } from '@/config/env';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { supabaseServer } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/auth/user';
import { isSyntheticEmail } from '@/lib/auth/username';
import { ORG_COOKIE, ORG_COOKIE_MAX_AGE, signOrgId, verifyOrgCookie } from './cookie';

export type Membership = {
  memberId: string;
  organization: { id: string; name: string; short_name: string; slug: string; status: string };
  role: { name: string; fullAccess: boolean; permissions: string[] };
  /** Modules ticked for this person. A full-access admin has all of the NGO's modules. */
  modules: string[];
  /** 'username' accounts are for staff without email and belong to one NGO. */
  kind: 'email' | 'username';
  /** Name of the person's main branch. */
  branch: string | null;
};

function secret() {
  return serverEnv().ORG_COOKIE_SECRET ?? 'dev-only-org-cookie-secret-change-me-please';
}

/** Active memberships of the signed-in user, ordered by name. RLS returns only the user's own rows. */
export const listMyOrgs = cache(async (): Promise<Membership[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('organization_members')
    .select('id, organization:organizations!inner(id, name, short_name, slug, status), role:roles!inner(name, active, full_access, role_permissions(permission)), member_modules(module), branch:branches!organization_members_organization_id_main_branch_id_fkey(name)')
    .eq('user_id', user.id)
    .eq('status', 'active');
  if (error) throw error;
  return (data ?? [])
    .filter((m) => m.organization.status === 'active' && m.role.active)
    .map((m) => ({
      memberId: m.id,
      organization: m.organization,
      role: { name: m.role.name, fullAccess: m.role.full_access, permissions: m.role.role_permissions.map((p) => p.permission) },
      modules: m.member_modules.map((x) => x.module),
      kind: isSyntheticEmail(user.email, serverEnv().SYNTHETIC_EMAIL_DOMAIN) ? ('username' as const) : ('email' as const),
      branch: m.branch?.name ?? null,
    }))
    .sort((a, b) => a.organization.name.localeCompare(b.organization.name));
});

/**
 * Names of NGOs that switched this person off. The database hides an NGO from them completely, so this reads only their
 * own rows with the server key, to say what happened instead of treating them as a new customer.
 */
export async function switchedOffFrom(userId: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin()
    .from('organization_members').select('organization:organizations!inner(name)').eq('user_id', userId).eq('status', 'inactive');
  if (error) throw error;
  return data.map((m) => m.organization.name);
}

/**
 * The organisation the user is working in: signed cookie → first membership by name.
 * Membership is re-checked on every request; returns null when the user belongs to no active organisation.
 */
export const getActiveOrg = cache(async (): Promise<Membership | null> => {
  const orgs = await listMyOrgs();
  if (!orgs.length) return null;
  const fromCookie = await verifyOrgCookie((await cookies()).get(ORG_COOKIE)?.value, secret());
  return orgs.find((m) => m.organization.id === fromCookie) ?? orgs[0]!;
});

/**
 * Switch organisation (server actions only): checks membership and sets the signed cookie. The membership is
 * read fresh: right after creating or joining an NGO, the cached list does not have it yet.
 */
export async function setActiveOrg(orgId: string): Promise<boolean> {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await supabaseServer();
  const { data: member } = await supabase
    .from('organization_members').select('id').eq('organization_id', orgId).eq('user_id', user.id).eq('status', 'active').maybeSingle();
  if (!member) return false;
  const store = await cookies();
  store.set(ORG_COOKIE, await signOrgId(orgId, secret()), {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: ORG_COOKIE_MAX_AGE,
  });
  return true;
}
