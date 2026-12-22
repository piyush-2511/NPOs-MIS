import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import type { BranchKind } from '@/lib/legacy/database.types';
import type { ListQuery } from '@/lib/views/filters';

export type BranchRow = {
  id: string;
  name: string;
  code: string | null;
  kind: BranchKind;
  address: string | null;
  state: string | null;
  district: string | null;
  pincode: string | null;
  phone: string | null;
  headMemberId: string | null;
  headName: string | null;
  openedOn: string | null;
  status: 'active' | 'closed';
};

export async function listBranches(orgId: string, q: ListQuery): Promise<{ rows: BranchRow[]; total: number }> {
  const supabase = await supabaseServer();
  let query = supabase
    .from('branches')
    .select(
      'id, name, code, kind, address, state, district, pincode, phone, head_member_id, opened_on, status, head:organization_members(profile:profiles!organization_members_profile_fkey(full_name, email))',
      { count: 'exact' },
    )
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (q.filters.status?.length) query = query.in('status', q.filters.status as ('active' | 'closed')[]);
  if (q.filters.kind?.length) query = query.in('kind', q.filters.kind as BranchKind[]);
  if (q.filters.state?.length) query = query.in('state', q.filters.state);
  if (q.q) {
    const term = q.q.replace(/[%,()]/g, ' ');
    query = query.or(`name.ilike.%${term}%,code.ilike.%${term}%,district.ilike.%${term}%`);
  }
  query = q.sort ? query.order(q.sort.key, { ascending: q.sort.dir === 'asc' }) : query.order('kind').order('name');
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  return {
    total: count ?? 0,
    rows: (data ?? []).map((b) => ({
      id: b.id,
      name: b.name,
      code: b.code,
      kind: b.kind,
      address: b.address,
      state: b.state,
      district: b.district,
      pincode: b.pincode,
      phone: b.phone,
      headMemberId: b.head_member_id,
      headName: b.head?.profile?.full_name || b.head?.profile?.email || null,
      openedOn: b.opened_on,
      status: b.status,
    })),
  };
}

/** Filter options from the data (with counts), read with the user's rights. */
export async function branchFacets(orgId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc('filter_facets', { p_org: orgId, p_entity: 'branches', p_field: 'state' });
  return (data ?? []).map((f) => ({ value: f.value, count: Number(f.n) }));
}

/** Active branches for pickers (program, beneficiary, session and activity forms). */
export async function listBranchOptions(orgId: string) {
  const supabase = await supabaseServer();
  const { data } = await supabase.from('branches').select('id, name').eq('organization_id', orgId).eq('status', 'active').is('deleted_at', null).order('name');
  return (data ?? []).map((b) => ({ id: b.id, name: b.name }));
}
