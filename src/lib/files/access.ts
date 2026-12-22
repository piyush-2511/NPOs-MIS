import 'server-only';
import { codeMissing } from '@/lib/auth/two-step';
import { getCurrentUser } from '@/lib/auth/user';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { supabaseServer } from '@/lib/supabase/server';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in person, or null when a step of signing in is still missing. */
export async function fileUser() {
  const user = await getCurrentUser();
  return user && !(await codeMissing()) ? user : null;
}

/** The person's own upload. The database shows everyone only their own rows here. */
export async function myUpload(id: string) {
  if (!UUID.test(id)) return null;
  const { data } = await (await supabaseServer()).from('files').select('id, storage_key, name, mime, size_bytes, status, uploaded_by').eq('id', id).maybeSingle();
  return data;
}

/** A finished file, if this person may see the record it belongs to. The database decides; the server key only reads the row. */
export async function openableFile(id: string) {
  if (!UUID.test(id)) return null;
  const { data: allowed, error } = await (await supabaseServer()).rpc('can_open_file', { p_file: id });
  if (error) throw error;
  if (!allowed) return null;
  const { data } = await supabaseAdmin().from('files').select('storage_key, name, mime').eq('id', id).eq('status', 'ready').maybeSingle();
  return data;
}
