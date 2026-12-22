import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';

export type Note = { id: string; kind: string; body: string; followUpOn: string | null; done: boolean; confidential: boolean; createdAt: string; createdBy: string };

export async function notesFor(beneficiaryId: string): Promise<Note[]> {
  const supabase = await supabaseServer();
  const { data } = await supabase.from('beneficiary_notes').select('*').eq('beneficiary_id', beneficiaryId).order('created_at', { ascending: false }).limit(200);
  return (data ?? []).map((n) => ({ id: n.id, kind: n.kind, body: n.body, followUpOn: n.follow_up_on, done: n.follow_up_done, confidential: n.confidential, createdAt: n.created_at, createdBy: n.created_by }));
}

export type FollowUp = { id: string; source: 'note' | 'referral' | 'service'; date: string; title: string; person: { id: string; name: string; code: string } | null };

/** Everything due by a date across notes, referrals and scheduled services (scope applies). */
export async function followUpsDue(orgId: string, until: string): Promise<FollowUp[]> {
  const supabase = await supabaseServer();
  const [{ data: notes }, { data: refs }, { data: svcs }] = await Promise.all([
    supabase.from('beneficiary_notes').select('id, body, follow_up_on, beneficiary:beneficiaries(id, full_name, code)').eq('organization_id', orgId).eq('follow_up_done', false).not('follow_up_on', 'is', null).lte('follow_up_on', until).limit(300),
    supabase.from('referrals').select('id, follow_up_on, external:external_programs(name), beneficiary:beneficiaries(id, full_name, code)').eq('organization_id', orgId).in('status', ['referred', 'applied', 'approved']).not('follow_up_on', 'is', null).lte('follow_up_on', until).limit(300),
    supabase.from('service_schedules').select('id, scheduled_on, service:services_catalogue(name_en), beneficiary:beneficiaries(id, full_name, code)').eq('organization_id', orgId).eq('status', 'scheduled').lte('scheduled_on', until).limit(300),
  ]);
  const p = (b: { id: string; full_name: string; code: string } | null) => (b ? { id: b.id, name: b.full_name, code: b.code } : null);
  return [
    ...(notes ?? []).map((n) => ({ id: n.id, source: 'note' as const, date: n.follow_up_on!, title: n.body.slice(0, 120), person: p(n.beneficiary) })),
    ...(refs ?? []).map((r) => ({ id: r.id, source: 'referral' as const, date: r.follow_up_on!, title: r.external?.name ?? '', person: p(r.beneficiary) })),
    ...(svcs ?? []).map((s) => ({ id: s.id, source: 'service' as const, date: s.scheduled_on, title: s.service?.name_en ?? '', person: p(s.beneficiary) })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
