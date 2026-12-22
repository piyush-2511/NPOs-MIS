import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

export type ReadyItem = { id: string; section: string; label: string; label_hi: string | null; must_have: boolean; auto: boolean; answer: string | null; result: string; note: string | null; active: boolean };
/** All papers, also the hidden ones. `result` is the answer of a person, or else of the app. */
export async function readiness(orgId: string): Promise<ReadyItem[]> {
  const { data, error } = await (await supabaseServer()).rpc('readiness', { p_org: orgId });
  if (error) throw error;
  return data as ReadyItem[];
}
