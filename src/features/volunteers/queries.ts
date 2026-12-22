import 'server-only';
import { loadFlexForm } from '@/lib/forms/flex';
import type { Membership } from '@/lib/org/active-org';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { allRows } from '@/lib/supabase/all-rows';
import { supabaseServer } from '@/lib/supabase/server';
import type { ListQuery } from '@/lib/views/filters';

const COLUMNS = 'id, file_no, type_id, name, registered_on, status_id, branch_id, phone, email, data' as const;
export type VolunteerRow = { id: string; file_no: string; type_id: string; name: string; registered_on: string; status_id: string; branch_id: string; phone: string | null; email: string | null; data: Record<string, unknown> };
export const VOLUNTEER_FILTERS = ['type_id', 'status_id', 'branch_id', 'registered'];
export const VOLUNTEER_SORTS = ['name', 'file_no', 'registered_on'];

export async function volunteerChoices(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const [form, { volunteer_status }, branches] = await Promise.all([loadFlexForm(orgId, 'volunteer', locale), listValues(orgId, ['volunteer_status'], locale), supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name')]);
  if (branches.error) throw branches.error;
  return { form, statuses: volunteer_status, branches: branches.data };
}
export type VolunteerChoices = Awaited<ReturnType<typeof volunteerChoices>>;

export async function listVolunteers(me: Membership, q: ListQuery) {
  const supabase = await supabaseServer();
  let query = supabase.from('volunteers').select(COLUMNS, { count: 'exact' }).eq('organization_id', me.organization.id);
  if (q.q) { const s = `%${q.q.replace(/[%_\\,()"]/g, '')}%`; query = query.or(`name.ilike.${s},file_no.ilike.${s},phone.ilike.${s}`); }
  for (const key of ['type_id', 'status_id', 'branch_id'] as const) if (q.filters[key]?.[0]) query = query.eq(key, q.filters[key][0]!);
  if (q.ranges.registered?.from) query = query.gte('registered_on', q.ranges.registered.from);
  if (q.ranges.registered?.to) query = query.lte('registered_on', q.ranges.registered.to);
  const sort = q.sort ?? { key: 'registered_on', dir: 'desc' };
  const from = (q.page - 1) * q.size;
  const { data, count, error } = await query.order(sort.key, { ascending: sort.dir === 'asc' }).order('id').range(from, from + q.size - 1);
  if (error) throw error;
  return { rows: data as VolunteerRow[], total: count ?? 0 };
}
export async function getVolunteer(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await (await supabaseServer()).from('volunteers').select(COLUMNS).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data as VolunteerRow | null;
}
export async function volunteerNames(orgId: string) {
  const supabase = await supabaseServer();
  const rows = await allRows(supabase.from('volunteers').select('id, name, file_no, status:lookup_values!volunteers_organization_id_status_id_fkey(behaviour)').eq('organization_id', orgId).order('name').order('id'));
  return rows.map((v) => ({ id: v.id, name: `${v.name} (${v.file_no})`, active: v.status?.behaviour !== 'closed' }));
}

export async function activityChoices(orgId: string, locale: string) {
  const supabase = await supabaseServer();
  const [lists, branches, departments, people] = await Promise.all([
    listValues(orgId, ['volunteer_activity', 'activity_stage', 'skill_name', 'skill_level'], locale), supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name'),
    supabase.from('departments').select('id, name, active').eq('organization_id', orgId).order('name'), colleagues(orgId)]);
  if (branches.error) throw branches.error;
  if (departments.error) throw departments.error;
  return { lists, branches: branches.data, departments: departments.data, people: people.map((p) => ({ id: p.memberId, name: p.name, active: p.active })) };
}
export type ActivityChoices = Awaited<ReturnType<typeof activityChoices>>;

const ACTIVITY = 'id, name_id, needed, starts_on, ends_on, department_id, branch_id, contact_id, stage_id, description, deliverables, file_id, file:files(name), skills:volunteer_activity_skills(skill_id, level_id), assigned:volunteer_assignments(hours, volunteer:volunteers(id, name, file_no, phone))' as const;
/** Without a period or a filter: the newest 200. `contactId` gives the activities one user looks after. */
export async function listActivities(orgId: string, f: { contactId?: string; name?: string; stage?: string; branch?: string; volunteer?: string } = {}) {
  const supabase = await supabaseServer();
  let query = supabase.from('volunteer_activities').select(ACTIVITY).eq('organization_id', orgId);
  if (f.contactId) query = query.eq('contact_id', f.contactId);
  if (f.name) query = query.eq('name_id', f.name);
  if (f.stage) query = query.eq('stage_id', f.stage);
  if (f.branch) query = query.eq('branch_id', f.branch);
  if (f.volunteer) {
    const { data, error } = await supabase.from('volunteer_assignments').select('activity_id').eq('volunteer_id', f.volunteer).limit(200);
    if (error) throw error;
    query = query.in('id', data.map((a) => a.activity_id));
  }
  const { data, error } = await query.order('starts_on', { ascending: false }).order('id').limit(200);
  if (error) throw error;
  return data;
}
export type ActivityRow = Awaited<ReturnType<typeof listActivities>>[number];
export async function getActivity(orgId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await (await supabaseServer()).from('volunteer_activities').select(ACTIVITY).eq('organization_id', orgId).eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
