import 'server-only';
import { cache } from 'react';
import { supabaseServer } from '@/lib/supabase/server';

export type Colleague = { memberId: string; userId: string; name: string; active: boolean };

/** Everyone who is or was a user of the NGO, for pickers and for "recorded by". */
export const colleagues = cache(async (orgId: string): Promise<Colleague[]> => {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('organization_members').select('id, user_id, status, profile:profiles!inner(full_name)').eq('organization_id', orgId);
  if (error) throw error;
  return data
    .map((m) => ({ memberId: m.id, userId: m.user_id, name: m.profile.full_name, active: m.status === 'active' }))
    .sort((a, b) => a.name.localeCompare(b.name));
});

/** From a sign-in id to a name. */
export async function nameOfUser(orgId: string): Promise<(userId: string | null) => string | null> {
  const names = new Map((await colleagues(orgId)).map((c) => [c.userId, c.name]));
  return (userId) => (userId ? (names.get(userId) ?? null) : null);
}
