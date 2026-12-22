import 'server-only';
import { storageOf } from '@/lib/storage';
import { supabaseAdmin } from '@/lib/supabase/admin';

type Due = { file_id: string; storage_key: string };

/** Deletes the bytes first, and only then tells the database. A file that could not be deleted is tried again next time. */
export async function deleteFiles(files: Due[]): Promise<{ photos: number; failed: number }> {
  const gone: string[] = [];
  let failed = 0;
  for (let i = 0; i < files.length; i += 10) {
    await Promise.all(files.slice(i, i + 10).map(async (f) => {
      try {
        await (await storageOf(f.storage_key)).delete(f.storage_key);
        gone.push(f.file_id);
      } catch (e) {
        failed++;
        console.error('[photos] delete', f.file_id, e);
      }
    }));
  }
  if (!gone.length) return { photos: 0, failed };
  const { data, error } = await supabaseAdmin().rpc('photo_files_gone', { p_files: gone });
  if (error) throw error;
  return { photos: data, failed };
}

/** Rejected photos, photos whose days in the trash are over, and uploads that were never sent. */
export async function purgeDue(limit = 200) {
  const { data, error } = await supabaseAdmin().rpc('photo_files_due', { p_limit: limit });
  if (error) throw error;
  return deleteFiles(data);
}
