import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';

/** Headline numbers for Program › Overview (RLS limits everything to the user's scope). */
export async function programOverview(orgId: string, today: string) {
  const supabase = await supabaseServer();
  const monthStart = `${today.slice(0, 7)}-01`;
  const head = { count: 'exact' as const, head: true };
  const [programs, people, availed, activities, noConsent, overdue, { data: recent }, { data: upcoming }] = await Promise.all([
    supabase.from('programs').select('id', head).eq('organization_id', orgId).eq('status', 'active').is('deleted_at', null),
    supabase.from('beneficiaries').select('id', head).eq('organization_id', orgId).eq('status', 'active').is('deleted_at', null),
    supabase.from('service_schedules').select('id', head).eq('organization_id', orgId).eq('status', 'availed').gte('availed_on', monthStart),
    supabase.from('activities').select('id', head).eq('organization_id', orgId).is('deleted_at', null).gte('start_date', monthStart).lte('start_date', today),
    supabase.from('beneficiaries').select('id', head).eq('organization_id', orgId).is('deleted_at', null).in('consent_status', ['missing', 'withdrawn']),
    supabase.from('service_schedules').select('id', head).eq('organization_id', orgId).eq('status', 'scheduled').lt('scheduled_on', today),
    supabase.from('beneficiaries').select('id, code, full_name, registered_on, place:places(path)').eq('organization_id', orgId).is('deleted_at', null).order('created_at', { ascending: false }).limit(6),
    supabase.from('service_sessions').select('id, title, session_date, program:programs(name)').eq('organization_id', orgId).is('deleted_at', null).gte('session_date', today).order('session_date').limit(6),
  ]);
  return {
    activePrograms: programs.count ?? 0,
    people: people.count ?? 0,
    availedThisMonth: availed.count ?? 0,
    activitiesThisMonth: activities.count ?? 0,
    consentMissing: noConsent.count ?? 0,
    overdue: overdue.count ?? 0,
    recent: (recent ?? []).map((b) => ({ id: b.id, code: b.code, name: b.full_name, registeredOn: b.registered_on, place: b.place?.path ?? null })),
    upcoming: (upcoming ?? []).map((s) => ({ id: s.id, title: s.title, date: s.session_date, program: s.program?.name ?? '' })),
  };
}
