import 'server-only';
import { photosById } from '@/features/photos/queries';
import { programNames } from '@/features/program-list/queries';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';
import type { SpecialDay } from './month';

const COLUMNS = 'id, title, publish_on, platform_id, format_id, pillar_id, goal_id, status_id, stage_id, program_id, assigned_to, day_name, brief, caption, hashtags, call_to_action, link' as const;

export async function postChoices(orgId: string, locale: string) {
  const [lists, programs, people] = await Promise.all([listValues(orgId, ['platform', 'content_format', 'content_pillar', 'content_goal', 'post_status', 'production_stage'], locale), programNames(orgId), colleagues(orgId)]);
  return { lists, programs, people: people.map((p) => ({ id: p.memberId, name: p.name, active: p.active })) };
}
export type PostChoices = Awaited<ReturnType<typeof postChoices>>;

/** Posts between two dates. With `undated`, also the ideas that have no date yet. */
export async function postsBetween(orgId: string, from: string, to: string, undated = false) {
  const supabase = await supabaseServer();
  let query = supabase.from('content_posts').select(`${COLUMNS}, photos:content_post_photos(count)`).eq('organization_id', orgId);
  query = undated ? query.or(`publish_on.is.null,and(publish_on.gte.${from},publish_on.lte.${to})`) : query.gte('publish_on', from).lte('publish_on', to);
  const { data, error } = await query.order('publish_on', { nullsFirst: false }).order('title').limit(500);
  if (error) throw error;
  return data.map((p) => ({ ...p, photos: p.photos[0]?.count ?? 0 }));
}
export type PostRow = Awaited<ReturnType<typeof postsBetween>>[number];

export async function getPost(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('content_posts').select(`${COLUMNS}, photos:content_post_photos(photo_id, sort)`).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { photos, ...post } = data;
  return { post, photos: await photosById(orgId, photos.sort((a, b) => a.sort - b.sort).map((p) => p.photo_id)) };
}
export type Post = NonNullable<Awaited<ReturnType<typeof getPost>>>['post'];

export async function specialDays(orgId: string): Promise<SpecialDay[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('special_days').select('id, month, day, year, name, name_hi, active').eq('organization_id', orgId).order('month').order('day').order('name');
  if (error) throw error;
  return data;
}
