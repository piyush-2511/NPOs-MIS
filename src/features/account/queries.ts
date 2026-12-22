import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { getCurrentUser } from '@/lib/auth/user';

/** The user's own recent sign-ins for Account. Uses the server key because only NGO admins may read this table. */
export async function recentSignIns(limit = 10) {
  const user = await getCurrentUser();
  if (!user) return [];
  const { data } = await supabaseAdmin()
    .from('sign_in_events')
    .select('id, event, ip, user_agent, at')
    .eq('user_id', user.id)
    .in('event', ['signed_in', 'password_changed', 'joined'])
    .order('at', { ascending: false })
    .limit(limit);
  return (data ?? []).map((r) => ({ id: r.id, event: r.event, ip: r.ip as string | null, user_agent: r.user_agent, created_at: r.at }));
}
