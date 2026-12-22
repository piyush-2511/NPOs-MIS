import 'server-only';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';

/** All policies, with how many people have accepted the version of today. */
export async function listPolicies(orgId: string) {
  const supabase = await supabaseServer();
  const [policies, counts] = await Promise.all([
    supabase.from('policies').select('id, title, category_id, version, approved_on, approved_by, review_on, applies_to, summary, collect_declarations, active, file_id, file:files(name)').eq('organization_id', orgId).order('title').order('id'),
    supabase.rpc('policy_counts', { p_org: orgId }),
  ]);
  if (policies.error) throw policies.error;
  if (counts.error) throw counts.error;
  const by = new Map(counts.data.map((c) => [c.policy_id, c]));
  return policies.data.map((p) => ({ ...p, accepted: by.get(p.id)?.accepted ?? 0, expected: by.get(p.id)?.expected ?? 0 }));
}
export type PolicyRow = Awaited<ReturnType<typeof listPolicies>>[number];

export type PolicyPerson = { board_member_id: string | null; member_id: string | null; name: string; accepted_on: string | null };
export async function policyPeople(orgId: string, policyId: string): Promise<PolicyPerson[]> {
  const supabase = await supabaseServer();
  return (await allRows(supabase.rpc('policy_people', { p_org: orgId, p_policy: policyId }).order('name').order('board_member_id').order('member_id'))) as PolicyPerson[];
}

export type MyPolicy = { id: string; title: string; version: string; summary: string | null; file_id: string | null; approved_on: string | null; collect_declarations: boolean; accepted_on: string | null };
/** The policies for staff, for the signed-in person. */
export async function myPolicies(orgId: string): Promise<MyPolicy[]> {
  const { data, error } = await (await supabaseServer()).rpc('my_policies', { p_org: orgId });
  if (error) throw error;
  return data as MyPolicy[];
}
