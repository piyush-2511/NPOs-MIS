import 'server-only';
import { defaultStorage, storageOf } from '@/lib/storage';
import { supabaseAdmin } from '@/lib/supabase/admin';

/**
 * Short addresses for many pictures at once, so a gallery does not ask the app for each one. Give only ids that the
 * person was already allowed to read from the database: nothing is checked here.
 */
export async function fileUrls(ids: (string | null)[], seconds = 3600): Promise<Record<string, string>> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return {};
  if (defaultStorage().kind !== 'r2') return Object.fromEntries(list.map((id) => [id, `/api/files/${id}`]));
  const { data, error } = await supabaseAdmin().from('files').select('id, storage_key, name').in('id', list).eq('status', 'ready');
  if (error) throw error;
  return Object.fromEntries(await Promise.all(data.map(async (f) => [f.id, (await (await storageOf(f.storage_key)).signedUrl(f.storage_key, f.name, seconds, true)) ?? `/api/files/${f.id}`] as const)));
}
