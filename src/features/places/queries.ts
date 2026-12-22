import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { PlaceLevel } from '@/lib/legacy/database.types';

export type PlaceOption = { id: string; name: string; nameHi: string | null; level: PlaceLevel; path: string; own: boolean };

const map = (p: { id: string; name: string; name_hi: string | null; level: PlaceLevel; path: string; organization_id: string | null }): PlaceOption => ({
  id: p.id,
  name: p.name,
  nameHi: p.name_hi,
  level: p.level,
  path: p.path,
  own: p.organization_id !== null,
});

/** Children of a place (or the States/UTs when parentId is null), directory rows plus this organisation's own. */
export async function listChildren(orgId: string, parentId: string | null): Promise<PlaceOption[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('places')
    .select('id, name, name_hi, level, path, organization_id')
    .eq('status', 'active')
    .or(`organization_id.is.null,organization_id.eq.${orgId}`)
    .order('name')
    .limit(2000);
  q = parentId ? q.eq('parent_id', parentId) : q.is('parent_id', null);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(map);
}

/** A place with every ancestor, top-down, so a picker can open already set to it. */
export async function getPlaceChain(placeId: string): Promise<PlaceOption[]> {
  const supabase = await supabaseServer();
  const chain: PlaceOption[] = [];
  let id: string | null = placeId;
  for (let i = 0; id && i < 6; i++) {
    const { data }: { data: { id: string; name: string; name_hi: string | null; level: PlaceLevel; path: string; organization_id: string | null; parent_id: string | null } | null } =
      await supabase.from('places').select('id, name, name_hi, level, path, organization_id, parent_id').eq('id', id).maybeSingle();
    if (!data) break;
    chain.unshift(map(data));
    id = data.parent_id;
  }
  return chain;
}

export async function getPlacePaths(ids: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return {};
  const supabase = await supabaseServer();
  const { data } = await supabase.from('places').select('id, path').in('id', unique);
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.path]));
}

export type SuggestionRow = {
  id: string;
  name: string;
  nameHi: string | null;
  level: string;
  parentId: string;
  parentPath: string;
  note: string | null;
  status: 'pending' | 'approved' | 'merged' | 'rejected';
  createdBy: string | null;
  createdAt: string;
  similar: { id: string; name: string; path: string; score: number }[];
};

export async function listSuggestions(orgId: string, status: 'pending' | 'all' = 'pending'): Promise<SuggestionRow[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('place_suggestions')
    .select('id, name, name_hi, level, parent_id, note, status, created_by, created_at, parent:places!place_suggestions_parent_id_fkey(path)')
    .eq('organization_id', orgId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (status === 'pending') q = q.eq('status', 'pending');
  const { data, error } = await q;
  if (error) throw error;
  return Promise.all(
    (data ?? []).map(async (s) => {
      const { data: m } = await supabase.rpc('match_places', { p_org: orgId, p_q: s.name, p_parent: s.parent_id, p_level: s.level, p_limit: 5 });
      return {
        id: s.id,
        name: s.name,
        nameHi: s.name_hi,
        level: s.level,
        parentId: s.parent_id,
        parentPath: s.parent?.path ?? '',
        note: s.note,
        status: s.status,
        createdBy: s.created_by,
        createdAt: s.created_at,
        similar: (m ?? []).sort((a, b) => b.score - a.score).slice(0, 5).map((x) => ({ id: x.id, name: x.name, path: x.path, score: x.score })),
      };
    }),
  );
}

export async function listOwnPlaces(orgId: string): Promise<PlaceOption[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from('places')
    .select('id, name, name_hi, level, path, organization_id')
    .eq('organization_id', orgId)
    .eq('status', 'active')
    .order('path')
    .limit(1000);
  return (data ?? []).map(map);
}

/** The organisation's home State (organizations.state is a name) as a directory row, to open pickers there. */
export async function homeState(state: string | null | undefined): Promise<PlaceOption | null> {
  if (!state) return null;
  const supabase = await supabaseServer();
  const { data } = await supabase
    .from('places')
    .select('id, name, name_hi, level, path, organization_id')
    .eq('level', 'state')
    .ilike('name', state.trim())
    .maybeSingle();
  return data ? map(data) : null;
}
