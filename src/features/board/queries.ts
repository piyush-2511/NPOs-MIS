import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

/** Everyone who is or was on the board. A board is small, so there are no pages. */
export async function boardMembers(orgId: string) {
  const { data, error } = await (await supabaseServer()).from('board_members').select('id, name, role_id, email, phone, starts_on, ends_on, is_signatory, photo_file_id, photo:files(name)').eq('organization_id', orgId).order('name').order('id');
  if (error) throw error;
  return data;
}
export type BoardMember = Awaited<ReturnType<typeof boardMembers>>[number];

export type BoardIds = { board_member_id: string; pan_last4: string | null; aadhaar_last4: string | null };
/** Only the last four characters. Empty for people who may not see them. */
export async function boardIds(orgId: string): Promise<BoardIds[]> {
  const { data, error } = await (await supabaseServer()).from('board_member_ids').select('board_member_id, pan_last4, aadhaar_last4').eq('organization_id', orgId);
  if (error) throw error;
  return data;
}

export type BoardName = { id: string; name: string; active: boolean; starts_on: string; ends_on: string | null };
/** For choosing a chairperson, a proposer and so on. */
export async function boardNames(orgId: string, today: string): Promise<BoardName[]> {
  const { data, error } = await (await supabaseServer()).from('board_members').select('id, name, starts_on, ends_on').eq('organization_id', orgId).order('name').order('id');
  if (error) throw error;
  return data.map((b) => ({ ...b, active: b.starts_on <= today && (!b.ends_on || b.ends_on >= today) }));
}

export async function governanceSettings(orgId: string) {
  const { data, error } = await (await supabaseServer()).from('governance_settings').select('board_quorum_percent, general_quorum_percent, min_present, fee_category_id').eq('organization_id', orgId).single();
  if (error) throw error;
  return data;
}
export type GovernanceSettings = Awaited<ReturnType<typeof governanceSettings>>;
export async function feeCategories(orgId: string) {
  const { data, error } = await (await supabaseServer()).rpc('fee_categories', { p_org: orgId });
  if (error) throw error;
  return data;
}
