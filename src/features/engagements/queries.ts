import 'server-only';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, donor_id, member_id, engaged_on, type_id, medium_id, plan_id, subject, direction, led_to_donation, description, remarks, donor:donors!inner(name, file_no)' as const;

export async function engagementChoices(orgId: string, locale: string) {
  const [lists, people] = await Promise.all([listValues(orgId, ['engagement_type', 'engagement_medium', 'donation_plan'], locale), colleagues(orgId)]);
  return { lists, people: people.map((p) => ({ id: p.memberId, name: p.name, active: p.active })) };
}
export type EngagementChoices = Awaited<ReturnType<typeof engagementChoices>>;

export async function listEngagements(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('donor_engagements').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) query = query.ilike('donor.name', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  for (const key of ['member_id', 'type_id', 'medium_id', 'donor_id', 'direction'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]!);
  if (q.ranges.on?.from) query = query.gte('engaged_on', q.ranges.on.from);
  if (q.ranges.on?.to) query = query.lte('engaged_on', q.ranges.on.to);
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('engaged_on', { ascending: q.sort?.dir === 'asc' }).order('created_at', { ascending: false }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}
export type EngagementRow = Awaited<ReturnType<typeof listEngagements>>['rows'][number];

export async function getEngagement(orgId: string, id: string): Promise<EngagementRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_engagements').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
export async function engagementsOf(donorId: string): Promise<EngagementRow[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_engagements').select(COLUMNS).eq('donor_id', donorId).order('engaged_on', { ascending: false }).limit(500);
  if (error) throw error;
  return data;
}
