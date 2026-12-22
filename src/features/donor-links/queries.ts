import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

type Ben = { id: string; name: string; file_no: string } | null;
/** The beneficiary is null when the person may see the donor but not that beneficiary. */
export async function linksOfDonor(donorId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_beneficiaries').select('beneficiary_id, since, note, beneficiary:beneficiaries(id, name, file_no)').eq('donor_id', donorId).order('since', { ascending: false }).limit(1000);
  if (error) throw error;
  return data as unknown as { beneficiary_id: string; since: string; note: string | null; beneficiary: Ben }[];
}
export type DonorLink = Awaited<ReturnType<typeof linksOfDonor>>[number];

export async function donorsOfBeneficiary(beneficiaryId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('donor_beneficiaries').select('donor_id, since, note, donor:donors(id, name, file_no)').eq('beneficiary_id', beneficiaryId).order('since', { ascending: false });
  if (error) throw error;
  return data;
}

/** Donors that have at least one linked beneficiary. */
export async function listLinks(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('donors').select('id, name, file_no, links:donor_beneficiaries!inner(beneficiary_id, beneficiary:beneficiaries(name))', { count: 'exact' }).eq('organization_id', me.organization.id).is('trashed_at', null);
  if (q.q) query = query.ilike('name', `%${q.q.replace(/[%_\\]/g, '\\$&')}%`);
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order('name', { ascending: q.sort?.dir !== 'desc' }).range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as unknown as { id: string; name: string; file_no: string; links: { beneficiary_id: string; beneficiary: { name: string } | null }[] }[], total: count ?? 0 };
}
export type LinkRow = Awaited<ReturnType<typeof listLinks>>['rows'][number];
