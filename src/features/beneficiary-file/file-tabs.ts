import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

/** The work done with one beneficiary, for the fixed tabs of the file. Each reads only what the person may see. */
export async function servicesOf(id: string) {
  const supabase = await supabaseServer();
  const [planned, given] = await Promise.all([
    supabase.from('service_schedules').select('id, scheduled_on, status, service:services(name), provider:service_providers(name)').eq('beneficiary_id', id).neq('status', 'availed').order('scheduled_on', { ascending: false }).limit(200),
    supabase.from('service_deliveries').select('id, starts_on, ends_on, contribution, charges, service:services(name), provider:service_providers(name)').eq('beneficiary_id', id).order('starts_on', { ascending: false }).limit(200),
  ]);
  if (planned.error) throw planned.error;
  if (given.error) throw given.error;
  return { planned: planned.data, given: given.data };
}

export async function assessmentsOf(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('assessments').select('id, assessed_on, template:assessment_templates(name, version)').eq('beneficiary_id', id).order('assessed_on', { ascending: false }).limit(200);
  if (error) throw error;
  return data;
}

export async function goalSheetsOf(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('goal_sheets').select('id, name, starts_on, ends_on, status_id').eq('beneficiary_id', id).order('starts_on', { ascending: false });
  if (error) throw error;
  return data;
}

export async function placementsOf(id: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.from('placements')
    .select('id, placed_on, salary, selection_id, offer_id, job:job_opportunities(id, name, role, sector_id, recruiter:recruiters(name))')
    .eq('beneficiary_id', id).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}
