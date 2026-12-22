import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { ReferralStatus } from '@/lib/legacy/database.types';

export type ExternalProgram = { id: string; name: string; kind: string; department: string | null; benefit: string | null; eligibility: string | null; documentsNeeded: string | null; url: string | null; contact: string | null; active: boolean };

export async function listExternal(orgId: string, includeInactive = false): Promise<ExternalProgram[]> {
  const supabase = await supabaseServer();
  let q = supabase.from('external_programs').select('*').eq('organization_id', orgId).order('name');
  if (!includeInactive) q = q.eq('active', true);
  const { data } = await q;
  return (data ?? []).map((e) => ({ id: e.id, name: e.name, kind: e.kind, department: e.department, benefit: e.benefit, eligibility: e.eligibility, documentsNeeded: e.documents_needed, url: e.url, contact: e.contact, active: e.active }));
}

export type ReferralRow = { id: string; status: ReferralStatus; referredOn: string; followUpOn: string | null; outcomeOn: string | null; applicationRef: string | null; benefitValue: number | null; notes: string | null; externalId: string; externalName: string; person: { id: string; name: string; code: string } | null };

export async function listReferrals(orgId: string, f: { status?: string; beneficiaryId?: string; externalId?: string } = {}): Promise<ReferralRow[]> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('referrals')
    .select('id, status, referred_on, follow_up_on, outcome_on, application_ref, benefit_value, notes, external_program_id, external:external_programs(name), beneficiary:beneficiaries(id, full_name, code)')
    .eq('organization_id', orgId)
    .order('referred_on', { ascending: false })
    .limit(500);
  if (f.status === 'open') q = q.in('status', ['referred', 'applied', 'approved']);
  else if (f.status) q = q.eq('status', f.status as ReferralStatus);
  if (f.beneficiaryId) q = q.eq('beneficiary_id', f.beneficiaryId);
  if (f.externalId) q = q.eq('external_program_id', f.externalId);
  const { data } = await q;
  return (data ?? []).map((r) => ({
    id: r.id, status: r.status, referredOn: r.referred_on, followUpOn: r.follow_up_on, outcomeOn: r.outcome_on, applicationRef: r.application_ref,
    benefitValue: r.benefit_value === null ? null : Number(r.benefit_value), notes: r.notes, externalId: r.external_program_id, externalName: r.external?.name ?? '—',
    person: r.beneficiary ? { id: r.beneficiary.id, name: r.beneficiary.full_name, code: r.beneficiary.code } : null,
  }));
}
