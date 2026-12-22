import 'server-only';
import { placePaths, placesUnder } from '@/features/place-list/queries';
import { programNames } from '@/features/program-list/queries';
import { fileUrls } from '@/lib/files/signed';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { nameOfUser } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const REPORT = 'id, program_id, place_id, place_name, activity_type_id, event_on, taken_by, what_happened, problem, who_affected, result, beneficiaries_count, created_by' as const;
const COLUMNS = `id, report_id, file_id, thumb_file_id, size_bytes, consent, children, rating, note, status, usable, reject_reason, reviewed_by, reviewed_at, trashed_at, home_title, home_since, created_at, created_by, report:field_reports!inner(${REPORT})` as const;
export const GALLERY_FILTERS = ['program_id', 'activity', 'use', 'rating', 'on'];
const UUID = /^[0-9a-f-]{36}$/i;
const clean = (s: string) => s.replace(/[%_\\,()"]/g, '');

export async function photoChoices(orgId: string, locale: string) {
  const [lists, programs, states] = await Promise.all([listValues(orgId, ['photo_activity', 'problem_theme'], locale), programNames(orgId), placesUnder(orgId, null, '')]);
  return { activities: lists.photo_activity, themes: lists.problem_theme, programs, states: states.filter((s) => s.active) };
}
export type PhotoChoices = Awaited<ReturnType<typeof photoChoices>>;

type Raw = {
  id: string; report_id: string; file_id: string | null; thumb_file_id: string | null; size_bytes: number; consent: string; children: boolean; rating: number | null; note: string | null; status: string; usable: boolean;
  reject_reason: string | null; reviewed_by: string | null; reviewed_at: string | null; trashed_at: string | null; home_title: string | null; home_since: string | null; created_at: string; created_by: string | null;
  report: { id: string; program_id: string; place_id: string | null; place_name: string | null; activity_type_id: string; event_on: string; taken_by: string | null; what_happened: string; problem: string | null; who_affected: string | null; result: string | null; beneficiaries_count: number | null; created_by: string | null };
};
export type PhotoView = Raw & { thumb: string | null; place: string };

/** Adds the picture address and the full name of the place. */
async function show(orgId: string, rows: Raw[]): Promise<PhotoView[]> {
  const [urls, places] = await Promise.all([fileUrls(rows.map((r) => r.thumb_file_id)), placePaths(orgId, rows.map((r) => r.report.place_id))]);
  return rows.map((r) => ({ ...r, thumb: r.thumb_file_id ? (urls[r.thumb_file_id] ?? null) : null, place: [r.report.place_name, r.report.place_id && places[r.report.place_id]].filter(Boolean).join(', ') }));
}

/** Ids of places whose name matches, to find photos by village. */
async function placesNamed(orgId: string, text: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('places').select('id').eq('organization_id', orgId).or(`name.ilike.%${clean(text)}%,name_hi.ilike.%${clean(text)}%`).limit(300);
  if (error) throw error;
  return data.map((p) => p.id);
}

export async function gallery(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('photos').select(COLUMNS, { count: 'exact' }).eq('organization_id', org).eq('status', 'approved');
  if (f('program_id')) query = query.eq('report.program_id', f('program_id')!);
  if (f('activity')) query = query.eq('report.activity_type_id', f('activity')!);
  if (f('use')) query = query.eq('usable', f('use') === 'ready');
  if (f('rating')) query = query.gte('rating', Number(f('rating')));
  if (q.ranges.on?.from) query = query.gte('report.event_on', q.ranges.on.from);
  if (q.ranges.on?.to) query = query.lte('report.event_on', q.ranges.on.to);
  if (q.q) {
    const ids = await placesNamed(org, q.q);
    query = query.or([`place_name.ilike.%${clean(q.q)}%`, ...(ids.length ? [`place_id.in.(${ids.join(',')})`] : [])].join(','), { referencedTable: 'report' });
  }
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('report(event_on)', { ascending: false }).order('created_at', { ascending: false }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: await show(org, data as Raw[]), total: count ?? 0 };
}

/** Photos that wait for review, the oldest report first. */
export async function waitingPhotos(orgId: string, limit = 100) {
  const supabase = await supabaseServer();
  const { data, count, error } = await supabase.from('photos').select(COLUMNS, { count: 'exact' }).eq('organization_id', orgId).eq('status', 'waiting').order('created_at').order('id').limit(limit);
  if (error) throw error;
  const [rows, who] = await Promise.all([show(orgId, data as Raw[]), nameOfUser(orgId)]);
  return { rows: rows.map((r) => ({ ...r, sentBy: who(r.created_by) })), total: count ?? 0 };
}

export async function myUploads(orgId: string, userId: string, page: number, size = 24) {
  const supabase = await supabaseServer();
  const from = (page - 1) * size;
  const { data, count, error } = await supabase.from('photos').select(COLUMNS, { count: 'exact' }).eq('organization_id', orgId).eq('created_by', userId).order('created_at', { ascending: false }).order('id').range(from, from + size - 1);
  if (error) throw error;
  return { rows: await show(orgId, data as Raw[]), total: count ?? 0 };
}

export async function trashedPhotos(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).eq('status', 'trash').order('trashed_at').limit(200);
  if (error) throw error;
  return show(orgId, data as Raw[]);
}

/** The newest approved photos: of one program, or of the whole NGO. */
export async function newestPhotos(orgId: string, limit: number, programId?: string) {
  const supabase = await supabaseServer();
  let query = supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).eq('status', 'approved');
  if (programId) query = query.eq('report.program_id', programId);
  const { data, error } = await query.order('report(event_on)', { ascending: false }).order('id').limit(limit);
  if (error) throw error;
  return show(orgId, data as Raw[]);
}

/** One photo with everything around it, or null. */
export async function getPhoto(orgId: string, id: string) {
  if (!UUID.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const raw = data as Raw;
  const [[photo], themes, same, people, posts, stories, who, full] = await Promise.all([
    show(orgId, [raw]),
    supabase.from('field_report_themes').select('theme_id').eq('report_id', raw.report_id),
    supabase.from('photos').select('id', { count: 'exact', head: true }).eq('report_id', raw.report_id),
    supabase.from('photo_people').select('beneficiary_id, beneficiary:beneficiaries(id, name, file_no)').eq('photo_id', id),
    supabase.from('content_post_photos').select('post:content_posts(id, title)').eq('photo_id', id),
    supabase.from('story_photos').select('story:stories(id, title)').eq('photo_id', id),
    nameOfUser(orgId), fileUrls([raw.file_id]),
  ]);
  for (const r of [themes, same, people, posts, stories]) if (r.error) throw r.error;
  return {
    ...photo!, full: raw.file_id ? (full[raw.file_id] ?? null) : null, themes: themes.data!.map((x) => x.theme_id), inReport: same.count ?? 1, people: people.data!.flatMap((x) => (x.beneficiary ? [x.beneficiary] : [])),
    usedIn: [...posts.data!.flatMap((x) => (x.post ? [{ href: `/marketing/calendar/${x.post.id}`, title: x.post.title }] : [])), ...stories.data!.flatMap((x) => (x.story ? [{ href: `/marketing/stories/${x.story.id}`, title: x.story.title }] : []))],
    sentBy: who(raw.created_by), reviewedBy: who(raw.reviewed_by),
  };
}
export type PhotoDetail = NonNullable<Awaited<ReturnType<typeof getPhoto>>>;

/** Small cards for the photo picker of posts and stories. */
export type PickPhoto = { id: string; thumb: string | null; label: string; usable: boolean };
export const asPick = (p: PhotoView): PickPhoto => ({ id: p.id, thumb: p.thumb, label: `${p.place.split(',')[0]}, ${p.report.event_on.split('-').reverse().join('/')}`, usable: p.usable });

export async function usablePhotos(orgId: string, q: string, programId: string | null, page: number, size = 24) {
  const supabase = await supabaseServer();
  let query = supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).eq('usable', true);
  if (programId) query = query.eq('report.program_id', programId);
  if (q.trim()) {
    const ids = await placesNamed(orgId, q.trim());
    query = query.or([`place_name.ilike.%${clean(q.trim())}%`, ...(ids.length ? [`place_id.in.(${ids.join(',')})`] : [])].join(','), { referencedTable: 'report' });
  }
  const from = (page - 1) * size;
  const { data, error } = await query.order('report(event_on)', { ascending: false }).order('id').range(from, from + size);
  if (error) throw error;
  return { photos: (await show(orgId, (data as Raw[]).slice(0, size))).map(asPick), more: data.length > size };
}

export async function photosById(orgId: string, ids: string[]): Promise<PickPhoto[]> {
  if (!ids.length) return [];
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).in('id', ids);
  if (error) throw error;
  const by = new Map((await show(orgId, data as Raw[])).map((p) => [p.id, asPick(p)]));
  // A photo the person may not see any more is still counted, so a published post can show the warning.
  return ids.map((id) => by.get(id) ?? { id, thumb: null, label: '', usable: false });
}

/** The pictures of Home. Everyone in the NGO may see them. */
export async function homePhotos(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('photos').select(COLUMNS).eq('organization_id', orgId).not('home_since', 'is', null).eq('usable', true).order('home_since', { ascending: false }).limit(10);
  if (error) throw error;
  const rows = await show(orgId, data as Raw[]);
  const full = await fileUrls(rows.map((r) => r.file_id));
  return rows.map((r) => ({ id: r.id, title: r.home_title ?? '', text: r.report.what_happened, place: r.place.split(',')[0]!, on: r.report.event_on, src: r.file_id ? (full[r.file_id] ?? '') : '', program_id: r.report.program_id }));
}
export type HomePhoto = Awaited<ReturnType<typeof homePhotos>>[number];
