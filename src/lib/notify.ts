import 'server-only';
import { getTranslations } from 'next-intl/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

type Note = { orgId: string; to: (string | null)[]; from: string; key: string; values: Record<string, string>; link: string; namespace?: 'finance.notes' | 'mkt.notes' | 'hr.notes' | 'gov.notes' };

/**
 * Puts a message behind the bell of each person, in their own language. `key` is a text under `finance.notes`, or another `namespace`.
 * The work itself is already saved, so a message that fails is only written to the log.
 */
export async function notify({ orgId, to, from, key, values, link, namespace = 'finance.notes' }: Note): Promise<void> {
  try {
    const ids = [...new Set(to)].filter((id): id is string => !!id && id !== from);
    if (!ids.length) return;
    const admin = supabaseAdmin();
    const people = await admin.from('organization_members').select('user_id, profile:profiles!inner(locale)').eq('organization_id', orgId).eq('status', 'active').in('user_id', ids);
    if (people.error) throw people.error;
    const rows = await Promise.all(people.data.map(async (p) => {
      const t = await getTranslations({ locale: p.profile.locale === 'hi' ? 'hi' : 'en', namespace });
      return { organization_id: orgId, user_id: p.user_id, title: t(`${key}.title`, values), body: t(`${key}.body`, values), link };
    }));
    const { error } = await admin.from('notifications').insert(rows);
    if (error) throw error;
  } catch (e) {
    console.error('[notify]', key, e);
  }
}

/** The people who have a permission in an NGO: full-access admins, and others with the module and the tick. */
export async function usersWho(orgId: string, permission: string): Promise<string[]> {
  const { data, error } = await supabaseAdmin()
    .from('organization_members')
    .select('user_id, role:roles!inner(full_access, active, role_permissions(permission)), member_modules(module)')
    .eq('organization_id', orgId).eq('status', 'active');
  if (error) {
    console.error('[notify] people', error);
    return [];
  }
  const needs = permission.split('.')[0];
  return data
    .filter((m) => m.role.active && (m.role.full_access || (m.member_modules.some((x) => x.module === needs) && m.role.role_permissions.some((p) => p.permission === permission))))
    .map((m) => m.user_id);
}
