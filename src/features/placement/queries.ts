import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

export const PLACEMENT_LISTS = ['job_sector', 'partnership_stage', 'opportunity_status', 'degree_exam', 'gender', 'skill_type', 'skill_name', 'skill_level', 'selection_status', 'offer_status'] as const;

export async function placementChoices(me: Membership, locale: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [lists, people, recruiters] = await Promise.all([
    listValues(org, PLACEMENT_LISTS, locale), colleagues(org),
    supabase.from('recruiters').select('id, name, active').eq('organization_id', org).order('name'),
  ]);
  if (recruiters.error) throw recruiters.error;
  return { lists, people, recruiters: recruiters.data };
}
export type PlacementChoices = Awaited<ReturnType<typeof placementChoices>>;

export type Recruiter = {
  id: string; name: string; code: string; contact_name: string; designation: string | null; phone: string | null; email: string; address_1: string | null; address_2: string | null;
  city: string | null; district: string | null; state: string | null; pin_code: string | null; sector_id: string; stage_id: string; website: string | null; last_contact_on: string | null; active: boolean;
};
const RECRUITER = 'id, name, code, contact_name, designation, phone, email, address_1, address_2, city, district, state, pin_code, sector_id, stage_id, website, last_contact_on, active';
const like = (s: string) => `%${s.replace(/[%_\\,()]/g, '')}%`;

export async function listRecruiters(orgId: string, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('recruiters').select(RECRUITER, { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) query = query.or(`name.ilike.${like(q.q)},code.ilike.${like(q.q)},contact_name.ilike.${like(q.q)},city.ilike.${like(q.q)}`);
  for (const k of ['sector_id', 'stage_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  if (f('active')) query = query.eq('active', f('active') === '1');
  const sort = q.sort ?? { key: 'name', dir: 'asc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as Recruiter[], total: count ?? 0 };
}

export type Opportunity = {
  id: string; name: string; code: string; recruiter_id: string; status_id: string; coordinator_id: string; spoc_name: string; spoc_email: string; spoc_phone: string;
  sector_id: string; role: string; description: string | null; positions: number; location: string; valid_till: string; interview_location: string | null; starts_on: string;
  pay: string | null; remarks: string | null; min_education_id: string | null; min_age: number | null; gender_id: string | null; disability: string | null;
  needs_motorcycle: boolean; min_experience: number | null; placements?: { count: number }[];
};
const OPPORTUNITY = 'id, name, code, recruiter_id, status_id, coordinator_id, spoc_name, spoc_email, spoc_phone, sector_id, role, description, positions, location, valid_till, interview_location, starts_on, pay, remarks, min_education_id, min_age, gender_id, disability, needs_motorcycle, min_experience';

export async function listOpportunities(orgId: string, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  let query = supabase.from('job_opportunities').select(`${OPPORTUNITY}, placements(count)`, { count: 'exact' }).eq('organization_id', orgId);
  if (q.q) query = query.or(`name.ilike.${like(q.q)},code.ilike.${like(q.q)},role.ilike.${like(q.q)},location.ilike.${like(q.q)}`);
  for (const k of ['recruiter_id', 'status_id', 'sector_id', 'coordinator_id'] as const) if (f(k)) query = query.eq(k, f(k)!);
  const r = q.ranges.valid;
  if (r?.from) query = query.gte('valid_till', r.from);
  if (r?.to) query = query.lte('valid_till', r.to);
  const sort = q.sort ?? { key: 'valid_till', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('name').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as Opportunity[], total: count ?? 0 };
}

export type Skill = { id: string; skill_type_id: string; skill_id: string; level_id: string };
export type Candidate = {
  id: string; selection_id: string; offer_id: string | null; placed_on: string | null; salary: number | null; note: string | null;
  beneficiary: { id: string; name: string; file_no: string; phone: string | null } | null;
};

export async function getOpportunity(orgId: string, id: string) {
  const supabase = await supabaseServer();
  const [o, skills, candidates] = await Promise.all([
    supabase.from('job_opportunities').select(OPPORTUNITY).eq('organization_id', orgId).eq('id', id).maybeSingle(),
    supabase.from('job_opportunity_skills').select('id, skill_type_id, skill_id, level_id').eq('opportunity_id', id),
    supabase.from('placements').select('id, selection_id, offer_id, placed_on, salary, note, beneficiary:beneficiaries(id, name, file_no, phone)').eq('opportunity_id', id).order('created_at'),
  ]);
  for (const r of [o, skills, candidates]) if (r.error) throw r.error;
  return o.data ? { opportunity: o.data as Opportunity, skills: skills.data as Skill[], candidates: candidates.data as unknown as Candidate[] } : null;
}
