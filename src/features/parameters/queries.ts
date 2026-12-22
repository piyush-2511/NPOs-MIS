import 'server-only';
import type { Membership } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/supabase/server';

/** The types, tabs and fields of one kind of record, as the admin has set them up. */
export async function formSetup(me: Membership, entity: string) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [types, sections, fields, lists] = await Promise.all([
    supabase.from('record_types').select('id, name, name_hi, counts_as, active').eq('organization_id', org).eq('entity', entity).order('sort').order('name'),
    supabase.from('form_sections').select('id, name, name_hi, storage, is_private, active, form_section_types(type_id)')
      .eq('organization_id', org).eq('entity', entity).order('sort').order('name'),
    supabase.from('form_fields')
      .select('id, section_id, label, label_hi, help, type, list_id, min_value, max_value, required, searchable, show_in_list, active, core_column, locked, form_field_types(type_id)')
      .eq('organization_id', org).eq('entity', entity).order('sort').order('key'),
    supabase.from('lookup_lists').select('id, name, name_hi').eq('organization_id', org).order('name'),
  ]);
  for (const r of [types, sections, fields, lists]) if (r.error) throw r.error;
  return {
    types: types.data!,
    lists: lists.data!,
    sections: sections.data!.map(({ form_section_types, ...s }) => ({
      ...s,
      types: form_section_types.map((x) => x.type_id),
      fields: fields.data!.filter((f) => f.section_id === s.id).map(({ form_field_types, ...f }) => ({ ...f, types: form_field_types.map((x) => x.type_id) })),
    })),
  };
}
export type FormSetup = Awaited<ReturnType<typeof formSetup>>;
export type RecordType = FormSetup['types'][number];
export type Section = FormSetup['sections'][number];
export type Field = Section['fields'][number];

/** All dropdown lists, and the values of the opened one. */
export async function listsSetup(me: Membership, chosen: string | undefined) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const lists = await supabase.from('lookup_lists').select('id, key, name, name_hi, behaviours, is_system, lookup_values(count)').eq('organization_id', org).order('name');
  if (lists.error) throw lists.error;
  const all = lists.data.map(({ lookup_values, ...l }) => ({ ...l, values: lookup_values[0]?.count ?? 0 }));
  const open = all.find((l) => l.id === chosen) ?? all[0];
  if (!open) return { lists: all, open: undefined, values: [], usedBy: [] };
  const [values, fields] = await Promise.all([
    supabase.from('lookup_values').select('id, label, label_hi, code, behaviour, active').eq('list_id', open.id).order('sort').order('label').limit(1000),
    supabase.from('form_fields').select('label, label_hi').eq('organization_id', org).eq('list_id', open.id).eq('active', true).order('label'),
  ]);
  if (values.error) throw values.error;
  if (fields.error) throw fields.error;
  return { lists: all, open, values: values.data, usedBy: fields.data };
}
export type ListsSetup = Awaited<ReturnType<typeof listsSetup>>;
export type ListRow = ListsSetup['lists'][number];
export type ValueRow = ListsSetup['values'][number];

export async function numberSetup(me: Membership) {
  const supabase = await supabaseServer();
  const org = me.organization.id;
  const [series, details, branch] = await Promise.all([
    supabase.from('number_series').select('key, name, pattern, digits, restart_yearly, next_value').eq('organization_id', org).order('name'),
    supabase.from('organization_details').select('financial_year_start_month').eq('organization_id', org).single(),
    supabase.from('branches').select('code').eq('organization_id', org).eq('active', true).order('created_at').limit(1).maybeSingle(),
  ]);
  if (series.error) throw series.error;
  if (details.error) throw details.error;
  return { series: series.data, startMonth: details.data.financial_year_start_month, branchCode: branch.data?.code ?? 'HO' };
}
export type Series = Awaited<ReturnType<typeof numberSetup>>['series'][number];
