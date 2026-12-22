import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, IndicatorSource } from '@/lib/legacy/database.types';

type Db = SupabaseClient<Database>;
export type Computed = { value: number; female: number | null; male: number | null };

/**
 * The value of a data-driven indicator for one period, read with the user's client (scope applies, so a coordinator
 * computes only what they can see; computed values are best refreshed by a program manager with full scope).
 */
export async function computeIndicator(
  db: Db,
  orgId: string,
  ind: { program_id: string; source: IndicatorSource; source_config: { service_id?: string; tool_id?: string } },
  from: string,
  to: string,
): Promise<Computed | null> {
  const p = ind.program_id;
  const head = { count: 'exact' as const, head: true };
  const bySex = (rows: { sex: string }[]): Computed => ({
    value: rows.length,
    female: rows.filter((r) => r.sex === 'female').length,
    male: rows.filter((r) => r.sex === 'male').length,
  });
  switch (ind.source) {
    case 'manual':
      return null;
    case 'beneficiaries_enrolled': {
      const { data } = await db.from('enrolments').select('beneficiary:beneficiaries(sex)').eq('program_id', p).gte('enrolled_on', from).lte('enrolled_on', to).limit(100000);
      return bySex((data ?? []).map((r) => ({ sex: r.beneficiary?.sex ?? 'other' })));
    }
    case 'services_availed': {
      let q = db.from('service_schedules').select('id', head).eq('program_id', p).eq('status', 'availed').gte('availed_on', from).lte('availed_on', to);
      if (ind.source_config.service_id) q = q.eq('service_id', ind.source_config.service_id);
      const { count } = await q;
      return { value: count ?? 0, female: null, male: null };
    }
    case 'people_served': {
      const { data } = await db.rpc('program_reach', { p_org: orgId, p_program: p, p_from: from, p_to: to });
      const rows = (data ?? []).map((r) => ({ sex: r.sex, n: Number(r.n) }));
      return { value: rows.reduce((a, r) => a + r.n, 0), female: rows.filter((r) => r.sex === 'female').reduce((a, r) => a + r.n, 0), male: rows.filter((r) => r.sex === 'male').reduce((a, r) => a + r.n, 0) };
    }
    case 'activities_held': {
      const { count } = await db.from('activities').select('id', head).eq('program_id', p).eq('status', 'done').is('deleted_at', null).gte('start_date', from).lte('start_date', to);
      return { value: count ?? 0, female: null, male: null };
    }
    case 'activity_participants': {
      const { data } = await db.from('activities').select('male_count, female_count, other_count, activity_participants(count)').eq('program_id', p).eq('status', 'done').is('deleted_at', null).gte('start_date', from).lte('start_date', to);
      const v = (data ?? []).reduce((a, r) => a + (r.male_count ?? 0) + (r.female_count ?? 0) + (r.other_count ?? 0) + ((r.activity_participants as unknown as { count: number }[])?.[0]?.count ?? 0), 0);
      return { value: v, female: null, male: null };
    }
    case 'assessment_avg': {
      if (!ind.source_config.tool_id) return null;
      const { data } = await db.from('assessments').select('score_pct').eq('program_id', p).eq('tool_id', ind.source_config.tool_id).gte('assessed_on', from).lte('assessed_on', to).limit(100000);
      if (!data?.length) return null;
      return { value: Math.round((data.reduce((a, r) => a + Number(r.score_pct), 0) / data.length) * 10) / 10, female: null, male: null };
    }
    case 'assessment_improved_pct': {
      if (!ind.source_config.tool_id) return null;
      const { data } = await db.rpc('assessment_change', { p_org: orgId, p_tool: ind.source_config.tool_id, p_program: p });
      if (!data?.length) return null;
      return { value: Math.round((data.filter((r) => Number(r.change) > 0).length / data.length) * 1000) / 10, female: null, male: null };
    }
    case 'referrals_received': {
      const { count } = await db.from('referrals').select('id', head).eq('program_id', p).eq('status', 'received').gte('outcome_on', from).lte('outcome_on', to);
      return { value: count ?? 0, female: null, male: null };
    }
    case 'batch_completed': {
      const { data } = await db
        .from('batch_members')
        .select('beneficiary:beneficiaries(sex), batch:batches!inner(program_id)')
        .eq('status', 'completed')
        .eq('batch.program_id', p)
        .gte('left_on', from)
        .lte('left_on', to)
        .limit(100000);
      return bySex((data ?? []).map((r) => ({ sex: r.beneficiary?.sex ?? 'other' })));
    }
  }
}
