import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';
import { localName } from '@/lib/i18n/label';

export type ListValue = { id: string; label: string; active: boolean; behaviour: string | null };

/** The values of the NGO's own dropdown lists, in the order the admin chose. */
export async function listValues<K extends string>(orgId: string, keys: readonly K[], locale: string): Promise<Record<K, ListValue[]>> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase
    .from('lookup_values').select('id, label, label_hi, active, behaviour, list:lookup_lists!inner(key)')
    .eq('organization_id', orgId).in('list.key', keys as readonly string[] as string[]).order('sort').order('label');
  if (error) throw error;
  return Object.fromEntries(
    keys.map((k) => [k, data.filter((v) => v.list.key === k).map((v) => ({ id: v.id, label: localName(locale, v.label, v.label_hi), active: v.active, behaviour: v.behaviour }))]),
  ) as Record<K, ListValue[]>;
}
