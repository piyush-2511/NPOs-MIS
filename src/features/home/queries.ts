import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';

/** The modules switched on for this person, in menu order. A full-access admin gets every module of the NGO. */
export async function myModules(me: Membership): Promise<string[]> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('organization_modules').select('module, info:modules!inner(sort)').eq('organization_id', me.organization.id);
  if (error) throw error;
  return data
    .filter((m) => me.role.fullAccess || me.modules.includes(m.module))
    .sort((a, b) => a.info.sort - b.info.sort)
    .map((m) => m.module);
}

/** The totals of the whole NGO, for everyone in it. */
export async function impactTotals(orgId: string) {
  const { data, error } = await (await supabaseServer()).rpc('impact_totals', { p_org: orgId });
  if (error) throw error;
  const n = (key: string) => Number(data.find((x) => x.key === key)?.n ?? 0);
  return { beneficiaries: n('beneficiaries'), services: n('services'), programs: n('programs') };
}
export type ImpactTotals = Awaited<ReturnType<typeof impactTotals>>;

/** Beneficiaries and scheduled services this person may see. */
export async function programNow(orgId: string) {
  const { data, error } = await (await supabaseServer()).rpc('program_now', { p_org: orgId });
  if (error) throw error;
  const n = (key: string) => Number(data.find((x) => x.key === key)?.n ?? 0);
  return { beneficiaries: n('beneficiaries'), upcoming: n('upcoming'), late: n('late') };
}

/** Three of the best photos that may be used outside. */
export async function bestPhotos(orgId: string) {
  const { data, error } = await (await supabaseServer()).from('photos').select('id').eq('organization_id', orgId).eq('status', 'approved').eq('usable', true).order('rating', { ascending: false }).order('reviewed_at', { ascending: false }).order('id').limit(3);
  if (error) throw error;
  return data.map((p) => p.id);
}
