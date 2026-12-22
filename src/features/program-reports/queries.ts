import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';

export type ReachRow = { sex: string; age_band: string; caste_category: string; disability: boolean; n: number };

export type ReportData = {
  reach: ReachRow[];
  people: number;
  services: { name: string; nameHi: string | null; people: number; times: number }[];
  activities: { date: string; name: string; place: string | null; participants: number }[];
  newRegistrations: number;
};

/** Everything a program report needs for a period (scope applies: users only count what they can see). */
export async function reportData(orgId: string, programId: string | null, from: string, to: string): Promise<ReportData> {
  const supabase = await supabaseServer();
  let svc = supabase
    .from('service_schedules')
    .select('beneficiary_id, quantity, service:services_catalogue(id, name_en, name_hi)')
    .eq('organization_id', orgId)
    .eq('status', 'availed')
    .gte('availed_on', from)
    .lte('availed_on', to)
    .limit(50000);
  let act = supabase
    .from('activities')
    .select('id, name, start_date, male_count, female_count, other_count, place:places(path), activity_participants(count)')
    .eq('organization_id', orgId)
    .is('deleted_at', null)
    .neq('status', 'cancelled')
    .gte('start_date', from)
    .lte('start_date', to)
    .order('start_date')
    .limit(500);
  let reg = supabase.from('beneficiaries').select('id', { count: 'exact', head: true }).eq('organization_id', orgId).gte('registered_on', from).lte('registered_on', to);
  if (programId) {
    svc = svc.eq('program_id', programId);
    act = act.eq('program_id', programId);
    reg = reg.eq('primary_program_id', programId);
  }
  const [{ data: reach }, { data: services }, { data: activities }, { count: regs }] = await Promise.all([
    supabase.rpc('program_reach', { p_org: orgId, p_program: programId, p_from: from, p_to: to }),
    svc,
    act,
    reg,
  ]);
  const bySvc = new Map<string, { name: string; nameHi: string | null; people: Set<string>; times: number }>();
  for (const s of services ?? []) {
    if (!s.service) continue;
    const e = bySvc.get(s.service.id) ?? { name: s.service.name_en, nameHi: s.service.name_hi, people: new Set<string>(), times: 0 };
    e.people.add(s.beneficiary_id);
    e.times += Number(s.quantity);
    bySvc.set(s.service.id, e);
  }
  const rows = (reach ?? []).map((r) => ({ ...r, n: Number(r.n) }));
  return {
    reach: rows,
    people: rows.reduce((a, r) => a + r.n, 0),
    services: [...bySvc.values()].map((e) => ({ name: e.name, nameHi: e.nameHi, people: e.people.size, times: e.times })).sort((a, b) => b.people - a.people),
    activities: (activities ?? []).map((a) => ({
      date: a.start_date,
      name: a.name,
      place: a.place?.path ?? null,
      participants: ((a.activity_participants as unknown as { count: number }[])?.[0]?.count ?? 0) + (a.male_count ?? 0) + (a.female_count ?? 0) + (a.other_count ?? 0),
    })),
    newRegistrations: regs ?? 0,
  };
}

/** Group reach rows by one dimension, largest first. */
export function breakdown(rows: ReachRow[], key: 'sex' | 'age_band' | 'caste_category' | 'disability') {
  const m = new Map<string, number>();
  for (const r of rows) m.set(String(r[key]), (m.get(String(r[key])) ?? 0) + r.n);
  const total = [...m.values()].reduce((a, b) => a + b, 0) || 1;
  return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ key: k, n, share: Math.round((n / total) * 100) }));
}
