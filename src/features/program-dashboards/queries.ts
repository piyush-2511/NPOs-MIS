import 'server-only';
import { localName } from '@/lib/i18n/label';
import { supabaseServer } from '@/lib/supabase/server';

export type CountRow = { chart: string; a: string | null; b: string | null; n: number };

/** The labels of some lists by their keys, because the beneficiary form keeps list keys. */
async function labelsByKey(orgId: string, lists: string[], locale: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('lookup_values').select('key, label, label_hi, sort, list:lookup_lists!inner(key)').eq('organization_id', orgId).in('list.key', lists).order('sort');
  if (error) throw error;
  const out: Record<string, { key: string; label: string }[]> = Object.fromEntries(lists.map((l) => [l, []]));
  for (const v of data) out[v.list.key]?.push({ key: v.key, label: localName(locale, v.label, v.label_hi) });
  return out;
}

async function labelsById(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('lookup_values').select('id, label, label_hi').eq('organization_id', orgId);
  if (error) throw error;
  return new Map(data.map((v) => [v.id, localName(locale, v.label, v.label_hi)]));
}

export async function overviewNumbers(orgId: string, from: string, to: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('program_overview', { p_org: orgId, p_from: from, p_to: to });
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.key, Number(r.n)])) as Record<string, number>;
}

export async function dashboardChoices(orgId: string) {
  const supabase = await supabaseServer();
  const [branches, providers] = await Promise.all([
    supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name'),
    supabase.from('service_providers').select('id, name, active').eq('organization_id', orgId).order('name'),
  ]);
  if (branches.error) throw branches.error;
  if (providers.error) throw providers.error;
  return { branches: branches.data, providers: providers.data };
}

/** `branch` and `provider` may be null, meaning all; the generated types cannot say so. */
export async function beneficiaryCounts(orgId: string, locale: string, f: { branch: string | null; from: string; to: string }) {
  const supabase = await supabaseServer();
  const [rows, keys, ids, types] = await Promise.all([
    supabase.rpc('beneficiary_counts', { p_org: orgId, p_branch: f.branch as string, p_from: f.from, p_to: f.to }),
    labelsByKey(orgId, ['gender', 'population', 'purpose_of_visit'], locale), labelsById(orgId, locale),
    supabase.from('record_types').select('id, name, name_hi').eq('organization_id', orgId),
  ]);
  if (rows.error) throw rows.error;
  if (types.error) throw types.error;
  const typeNames = new Map(types.data.map((t) => [t.id, localName(locale, t.name, t.name_hi)]));
  return { rows: rows.data.map((r) => ({ ...r, n: Number(r.n) })) as CountRow[], keys, ids, typeNames };
}

export async function serviceCounts(orgId: string, locale: string, f: { branch: string | null; provider: string | null; from: string; to: string }) {
  const supabase = await supabaseServer();
  const [rows, keys, ids, departments, services] = await Promise.all([
    supabase.rpc('service_counts', { p_org: orgId, p_branch: f.branch as string, p_provider: f.provider as string, p_from: f.from, p_to: f.to }),
    labelsByKey(orgId, ['gender'], locale), labelsById(orgId, locale),
    supabase.from('departments').select('id, name').eq('organization_id', orgId),
    supabase.from('services').select('id, name').eq('organization_id', orgId),
  ]);
  for (const r of [rows, departments, services]) if (r.error) throw r.error;
  return {
    rows: rows.data!.map((r) => ({ ...r, n: Number(r.n) })) as CountRow[], keys, ids,
    departments: new Map(departments.data!.map((d) => [d.id, d.name])), services: new Map(services.data!.map((s) => [s.id, s.name])),
  };
}
