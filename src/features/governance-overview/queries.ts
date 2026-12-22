import 'server-only';
import { addDays } from '@/lib/hr/calendar';
import { supabaseServer } from '@/lib/supabase/server';

/** Everything the overview shows, besides the readiness list. */
export async function governanceOverview(orgId: string, today: string) {
  const supabase = await supabaseServer();
  const soon = addDays(today, 30);
  const [numbers, next, unsigned, filings, policies, registrations, terms, follow] = await Promise.all([
    supabase.rpc('governance_numbers', { p_org: orgId }),
    supabase.from('meetings').select('id, title, meets_on, starts_at').eq('organization_id', orgId).eq('status', 'scheduled').gte('meets_on', today).order('meets_on').order('starts_at').limit(1),
    // Past meetings that nobody finished: no minutes yet, or no signature.
    supabase.from('meetings').select('id, title, meets_on, minutes').eq('organization_id', orgId).is('signed_at', null).neq('status', 'cancelled').lt('meets_on', today).order('meets_on').limit(20),
    supabase.from('compliance_filings').select('id, period, due_on, type_id').eq('organization_id', orgId).neq('status', 'filed').lte('due_on', soon).order('due_on').limit(30),
    supabase.from('policies').select('id, title, review_on').eq('organization_id', orgId).eq('active', true).lt('review_on', today).order('review_on').limit(20),
    supabase.from('registrations').select('id, type_id, valid_to').eq('organization_id', orgId).limit(500),
    supabase.from('board_members').select('id, name, ends_on').eq('organization_id', orgId).gte('ends_on', today).lte('ends_on', addDays(today, 120)).order('ends_on').limit(20),
    supabase.from('resolutions').select('id, number, follow_up_due').eq('organization_id', orgId).is('follow_up_done_on', null).lt('follow_up_due', today).order('follow_up_due').limit(20),
  ]);
  for (const r of [numbers, next, unsigned, filings, policies, registrations, terms, follow]) if (r.error) throw r.error;
  const n = Object.fromEntries((numbers.data ?? []).map((x) => [x.key, Number(x.n)]));
  return {
    counts: { board: n.board ?? 0, resolutions: n.resolutions ?? 0, policies: n.policies ?? 0, overdue: n.overdue ?? 0, fees: n.fees ?? 0 },
    next: next.data?.[0] ?? null, unsigned: (unsigned.data ?? []).map(({ minutes, ...m }) => ({ ...m, written: !!minutes })), filings: filings.data ?? [], policies: policies.data ?? [], registrations: registrations.data ?? [], terms: terms.data ?? [], follow: follow.data ?? [],
  };
}
