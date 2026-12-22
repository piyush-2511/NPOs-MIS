import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

/** Space used by every file of the NGO. `full` means that new photos are refused. */
export async function storageState(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('storage_state', { p_org: orgId }).single();
  if (error) throw error;
  const percent = Number(data.percent);
  return { used: Number(data.used), limit: Number(data.limit_bytes), percent, warn: percent >= data.warn_percent, full: percent >= data.stop_percent, warnAt: data.warn_percent, stopAt: data.stop_percent };
}
export type StorageState = Awaited<ReturnType<typeof storageState>>;

export async function storageByProgram(orgId: string) {
  const supabase = await supabaseServer();
  const [programs, settings, counts] = await Promise.all([
    supabase.rpc('storage_by_program', { p_org: orgId }), supabase.from('storage_settings').select('warn_percent, trash_days').eq('organization_id', orgId).single(),
    supabase.from('photos').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).in('status', ['approved', 'trash']),
  ]);
  for (const r of [programs, settings, counts]) if (r.error) throw r.error;
  return { programs: programs.data!.map((p) => ({ ...p, bytes: Number(p.bytes), photos: Number(p.photos) })), settings: settings.data!, photos: counts.count ?? 0 };
}
