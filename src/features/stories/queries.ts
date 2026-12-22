import 'server-only';
import { photosById } from '@/features/photos/queries';
import { programNames } from '@/features/program-list/queries';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, kind_id, title, language_id, status_id, program_id, summary, story_text, published_link, goal, audience, key_messages, channels, timeline, hashtags, updated_at' as const;

export async function storyChoices(orgId: string, locale: string) {
  const [lists, programs] = await Promise.all([listValues(orgId, ['story_kind', 'story_language', 'story_status', 'problem_theme', 'platform'], locale), programNames(orgId)]);
  return { lists, programs };
}
export type StoryChoices = Awaited<ReturnType<typeof storyChoices>>;

export async function listStories(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('stories').select('id, title, summary, kind_id, language_id, status_id, updated_at, photos:story_photos(count)', { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('title', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  for (const key of ['kind_id', 'status_id', 'program_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]!);
  const sort = q.sort ?? { key: 'updated_at', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data.map((s) => ({ ...s, photos: s.photos[0]?.count ?? 0 })), total: count ?? 0 };
}
export type StoryRow = Awaited<ReturnType<typeof listStories>>['rows'][number];

export async function getStory(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('stories').select(`${COLUMNS}, themes:story_themes(theme_id), photos:story_photos(photo_id, sort)`).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { themes, photos, ...story } = data;
  return { story: { ...story, themes: themes.map((t) => t.theme_id) }, photos: await photosById(orgId, photos.sort((a, b) => a.sort - b.sort).map((p) => p.photo_id)) };
}
export type Story = NonNullable<Awaited<ReturnType<typeof getStory>>>['story'];
