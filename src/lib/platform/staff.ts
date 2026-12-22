import 'server-only';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { serverEnv } from '@/config/env';
import { supabaseServer } from '@/lib/legacy/supabase';
import { requireEmailCode } from '@/lib/auth/two-step';
import { getCurrentUser } from '@/lib/auth/user';

export type StaffRole = 'super_admin' | 'support' | 'billing' | 'readonly';

/**
 * Guard for every console page, action and route handler. Requires: console host, signed-in user on the
 * platform_staff allowlist, an emailed code, and (optionally) an allowed IP. Anyone else gets a 404.
 */
export async function requirePlatformStaff(next = '/console'): Promise<{ userId: string; role: StaffRole }> {
  const h = await headers();
  if (h.get('x-impactos-host') !== 'console') notFound();
  const allow = serverEnv().CONSOLE_IP_ALLOWLIST?.split(',').map((s) => s.trim()).filter(Boolean);
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (allow?.length && (!ip || !allow.includes(ip))) notFound();

  const user = await getCurrentUser();
  if (!user) redirect(`/console/login?next=${encodeURIComponent(next)}`);
  const supabase = await supabaseServer();
  const { data } = await supabase.from('platform_staff').select('role, active').eq('user_id', user.id).maybeSingle();
  if (!data?.active) notFound();
  await requireEmailCode(next);
  return { userId: user.id, role: data.role };
}
