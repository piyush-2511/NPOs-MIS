import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';

/** The modules switched on for this person, in menu order. A full-access admin gets every module of the NGO. */
export async function myModules(me: Membership): Promise<string[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_modules').select('module, info:modules!inner(sort)').eq('organization_id', me.organization.id);
  if (error) throw error;
  return data
    .filter((m) => me.role.fullAccess || me.modules.includes(m.module))
    .sort((a, b) => a.info.sort - b.info.sort)
    .map((m) => m.module);
}
