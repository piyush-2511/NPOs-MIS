import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export const MEETING_FILTERS = ['type_id', 'status', 'meets_on'];
export const MEETING_SORTS = ['meets_on', 'title'];
export async function listMeetings(orgId: string, q: ListQuery) {
  let query = (await supabaseServer()).from('meetings').select('id, title, type_id, meets_on, starts_at, status, minutes, signed_at, attendees:meeting_attendees(count)', { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) query = query.ilike('title', `%${q.q.replace(/[%_\\,()"]/g, '')}%`);
  if (q.filters.type_id?.[0]) query = query.eq('type_id', q.filters.type_id[0]);
  if (q.filters.status?.[0]) query = query.eq('status', q.filters.status[0]);
  if (q.ranges.meets_on?.from) query = query.gte('meets_on', q.ranges.meets_on.from);
  if (q.ranges.meets_on?.to) query = query.lte('meets_on', q.ranges.meets_on.to);
  const sort = q.sort ?? { key: 'meets_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data.map(({ minutes, attendees, ...m }) => ({ ...m, written: !!minutes, present: attendees[0]?.count ?? 0 })), total: count ?? 0 };
}
export type MeetingRow = Awaited<ReturnType<typeof listMeetings>>['rows'][number];

export type SignedFacts = {
  type: string; chair: string | null; secretary: string | null; signed_by: string; needed: number; expected: number; present: string[]; absent: string[];
  resolutions: { number: string; text: string; proposed: string | null; seconded: string | null; for: number; against: number; abstained: number; passed: boolean }[];
};
export async function getMeeting(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await (await supabaseServer()).from('meetings')
    .select('id, type_id, title, meets_on, starts_at, held_as, venue, chair_id, secretary_id, agenda, note, status, minutes, notice_sent_at, notice_count, signed_at, signed_facts').eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data && { ...data, starts_at: data.starts_at.slice(0, 5), signed_facts: data.signed_facts as unknown as SignedFacts | null };
}
export type Meeting = NonNullable<Awaited<ReturnType<typeof getMeeting>>>;

export type Person = { board_member_id: string | null; association_member_id: string | null; name: string; role_id: string | null; number: string | null; email: string | null; present: boolean };
/** Who belongs to the meeting: the board of that day, or all members for a general meeting. */
export async function meetingPeople(id: string): Promise<Person[]> {
  const supabase = await supabaseServer();
  return (await allRows(supabase.rpc('meeting_people', { p_meeting: id }).order('name').order('board_member_id').order('association_member_id'))) as Person[];
}
export async function meetingQuorum(id: string) {
  const { data, error } = await (await supabaseServer()).rpc('meeting_quorum', { p_meeting: id }).maybeSingle();
  if (error) throw error;
  return data ?? { needed: 0, present: 0, expected: 0 };
}
/** Past meetings whose minutes are still open, for a decision that is written down later. */
export async function openMeetings(orgId: string, today: string) {
  const { data, error } = await (await supabaseServer()).from('meetings').select('id, title, meets_on').eq('organization_id', orgId).is('signed_at', null).neq('status', 'cancelled').lte('meets_on', today).order('meets_on', { ascending: false }).order('id').limit(100);
  if (error) throw error;
  return data;
}
