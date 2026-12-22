import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

export const PLACE_LEVELS = ['state', 'district', 'block', 'panchayat', 'village'] as const;
export type PlaceLevel = (typeof PLACE_LEVELS)[number];
export type Place = { id: string; level: PlaceLevel; name: string; name_hi: string | null; code: string | null; parent_id: string | null; active: boolean };

const COLUMNS = 'id, level, name, name_hi, code, parent_id, active';

/** The places under one place, or the states. A search looks at every level. */
export async function placesUnder(orgId: string, parentId: string | null, q: string) {
  const supabase = await supabaseServer();
  let query = supabase.from('places').select(COLUMNS).eq('organization_id', orgId);
  const text = q.trim().replace(/[%_\\,()]/g, '');
  if (text) query = query.or(`name.ilike.%${text}%,name_hi.ilike.%${text}%,code.ilike.%${text}%`);
  else query = parentId ? query.eq('parent_id', parentId) : query.is('parent_id', null);
  const { data, error } = await query.order('name').limit(text ? 200 : 2000);
  if (error) throw error;
  return data as Place[];
}

/** A place and every place above it, from the state down. */
export async function placeChain(orgId: string, id: string | null): Promise<Place[]> {
  const supabase = await supabaseServer();
  const chain: Place[] = [];
  for (let i = 0, at = id; at && i < PLACE_LEVELS.length; i++) {
    const { data, error } = await supabase.from('places').select(COLUMNS).eq('organization_id', orgId).eq('id', at).maybeSingle();
    if (error) throw error;
    if (!data) break;
    chain.unshift(data as Place);
    at = data.parent_id;
  }
  return chain;
}

/** "Village, Panchayat, Block, District, State" for each place, for lists that show where something happened. */
export async function placePaths(orgId: string, ids: (string | null)[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const id of [...new Set(ids.filter((x): x is string => !!x))]) out[id] = (await placeChain(orgId, id)).reverse().map((p) => p.name).join(', ');
  return out;
}
