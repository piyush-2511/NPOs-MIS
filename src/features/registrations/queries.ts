import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

export async function listRegistrations(orgId: string) {
  const { data, error } = await (await supabaseServer()).from('registrations').select('id, type_id, number, valid_from, valid_to, remarks, file_id, file:files(name)').eq('organization_id', orgId).order('valid_from', { ascending: false }).order('id').limit(500);
  if (error) throw error;
  return data;
}
export type Registration = Awaited<ReturnType<typeof listRegistrations>>[number];
