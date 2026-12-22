import 'server-only';
import { loadFlexForm } from '@/lib/forms/flex';
import type { FlexField } from '@/lib/forms/flex-values';
import { listValues } from '@/lib/org/lists';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';
import { programNames } from '@/features/program-list/queries';

const COLUMNS = 'id, file_no, name, type_id, registered_on, branch_id, status_id, manager_id, phone, photo_file_id, data, trashed_at, updated_at' as const;
export const BENEFICIARY_SORTS = ['name', 'file_no', 'registered_on'];
export const BENEFICIARY_FILTERS = ['branch_id', 'type_id', 'status_id', 'gender', 'purpose', 'population', 'registered', 'program', 'by', 'mine', 'trash'];
/** Where "Search by" looks. The keys are fields of the starting form. */
export const SEARCH_BY = ['name', 'file_no', 'city', 'parent', 'phone', 'aadhaar'] as const;

const like = (s: string) => `%${s.replace(/[%_\\]/g, '\\$&')}%`;

/** Everything the beneficiary pages need to draw names and choices. */
export async function beneficiaryChoices(me: Membership, locale: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [form, lists, branches, programs] = await Promise.all([
    loadFlexForm(org, 'beneficiary', locale),
    listValues(org, ['beneficiary_status'], locale),
    supabase.from('branches').select('id, name, code, active').eq('organization_id', org).order('name'),
    programNames(org),
  ]);
  if (branches.error) throw branches.error;
  const field = (key: string): FlexField | undefined => form.sections.flatMap((s) => s.fields).find((f) => f.key === key);
  return { form, statuses: lists.beneficiary_status, branches: branches.data, programs, field };
}
export type BeneficiaryChoices = Omit<Awaited<ReturnType<typeof beneficiaryChoices>>, 'field'>;

export type BeneficiaryRow = {
  id: string; file_no: string; name: string; type_id: string; registered_on: string; branch_id: string; status_id: string;
  manager_id: string | null; phone: string | null; photo_file_id: string | null; data: Record<string, unknown>; trashed_at: string | null; updated_at: string;
};

export async function listBeneficiaries(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  const f = (k: string) => q.filters[k]?.[0];
  const program = f('program');
  let query = supabase
    .from('beneficiaries')
    .select(program ? `${COLUMNS}, beneficiary_programs!inner(program_id)` : COLUMNS, { count: 'exact' })
    .eq('organization_id', me.organization.id);
  query = f('trash') === '1' ? query.not('trashed_at', 'is', null) : query.is('trashed_at', null);
  if (program) query = query.eq('beneficiary_programs.program_id', program).is('beneficiary_programs.left_on', null);
  if (q.q) {
    const by = (SEARCH_BY as readonly string[]).includes(f('by') ?? '') ? f('by') : 'name';
    if (by === 'file_no') query = query.ilike('file_no', like(q.q));
    else if (by === 'city') query = query.ilike('data->>city_or_taluk', like(q.q));
    else if (by === 'parent') query = query.ilike('data->>parent_guardian', like(q.q));
    else if (by === 'phone') query = query.ilike('phone', like(q.q));
    else if (by === 'aadhaar') query = query.eq('data->>aadhaar_last_4_digits', q.q.slice(-4));
    else query = query.ilike('name', like(q.q));
  }
  for (const key of ['branch_id', 'type_id', 'status_id'] as const) if (f(key)) query = query.eq(key, f(key)!);
  if (f('gender')) query = query.eq('data->>gender', f('gender')!);
  if (f('purpose')) query = query.eq('data->>purpose_of_visit', f('purpose')!);
  if (f('population')) query = query.eq('data->>population', f('population')!);
  if (f('mine') === '1') query = query.eq('manager_id', me.memberId);
  const r = q.ranges.registered;
  if (r?.from) query = query.gte('registered_on', r.from);
  if (r?.to) query = query.lte('registered_on', r.to);
  const sort = q.sort ?? { key: 'registered_on', dir: 'desc' };
  query = query.order(sort.key, { ascending: sort.dir === 'asc' }).order('file_no', { ascending: false });
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as BeneficiaryRow[], total: count ?? 0 };
}

export async function getBeneficiary(me: Membership, id: string): Promise<BeneficiaryRow | null> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('beneficiaries').select(COLUMNS).eq('organization_id', me.organization.id).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as BeneficiaryRow | null;
}

export type Entry = { id: string; section_id: string; is_list: boolean; data: Record<string, unknown>; created_at: string };

/** The tabs of the file: answers, programs, and the history of status and branch. Private tabs come back only when allowed. */
export async function beneficiaryFile(id: string) {
  const supabase = await supabaseServer();
  const [entries, programs, statuses, moves, consents] = await Promise.all([
    supabase.from('beneficiary_entries').select('id, section_id, is_list, data, created_at').eq('beneficiary_id', id).order('created_at'),
    supabase.from('beneficiary_programs').select('id, program_id, joined_on, left_on, note').eq('beneficiary_id', id).order('joined_on', { ascending: false }),
    supabase.from('beneficiary_status_changes').select('id, from_status_id, to_status_id, changed_on, reason, created_by').eq('beneficiary_id', id).order('changed_on', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('beneficiary_branch_changes').select('id, from_branch_id, to_branch_id, changed_on, reason, created_by').eq('beneficiary_id', id).order('changed_on', { ascending: false }),
    supabase.from('beneficiary_consents').select('id, purpose, given_on, given_by, relationship, method, withdrawn_on, withdrawn_reason').eq('beneficiary_id', id).order('given_on', { ascending: false }),
  ]);
  for (const r of [entries, programs, statuses, moves, consents]) if (r.error) throw r.error;
  return {
    entries: entries.data as Entry[], programs: programs.data!, statuses: statuses.data!, moves: moves.data!, consents: consents.data!,
  };
}
export type BeneficiaryFileData = Awaited<ReturnType<typeof beneficiaryFile>>;

export async function bankDetails(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('beneficiary_bank')
    .select('account_holder, joint_holder, account_last4, bank_name, branch_name, ifsc, account_type, remarks').eq('beneficiary_id', id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Names for a short list of beneficiaries, such as the members of a batch. */
export async function beneficiaryNames(orgId: string, ids: string[]) {
  if (!ids.length) return new Map<string, { name: string; file_no: string }>();
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('beneficiaries').select('id, name, file_no').eq('organization_id', orgId).in('id', ids.slice(0, 1000));
  if (error) throw error;
  return new Map(data.map((b) => [b.id, { name: b.name, file_no: b.file_no }]));
}
