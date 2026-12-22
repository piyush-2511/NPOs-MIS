import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';

/** Display names for user ids (uploaders, reviewers, staff). */
export async function userNames(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const supabase = await supabaseServer();
  const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', unique);
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.full_name || p.email?.split('@')[0] || '—']));
}
