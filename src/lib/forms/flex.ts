import 'server-only';
import { cache } from 'react';
import { localName } from '@/lib/i18n/label';
import { colleagues } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import type { FlexField, FlexForm, FlexOption, FlexType } from './flex-values';

/**
 * The admin's form for one kind of record, with every type, section and field, also the hidden ones (saved values of
 * hidden fields are still shown in profiles and kept when a record is saved). Choices of a field kept in its own column
 * (such as status) are saved by id; choices of the admin's own fields are saved by key, like app.check_form expects.
 */
export const loadFlexForm = cache(async (orgId: string, entity: string, locale: string): Promise<FlexForm> => {
  const supabase = await supabaseServer();
  const [types, sections, fields, values, branches, people] = await Promise.all([
    supabase.from('record_types').select('id, key, name, name_hi, counts_as, active').eq('organization_id', orgId).eq('entity', entity).order('sort').order('name'),
    supabase.from('form_sections').select('id, key, name, name_hi, storage, is_private, active, form_section_types(type_id)').eq('organization_id', orgId).eq('entity', entity).order('sort').order('name'),
    supabase.from('form_fields').select('id, key, label, label_hi, help, type, list_id, min_value, max_value, required, searchable, show_in_list, sort, active, core_column, locked, section_id, form_field_types(type_id)')
      .eq('organization_id', orgId).eq('entity', entity).order('sort').order('key'),
    supabase.from('lookup_values').select('id, key, list_id, label, label_hi, active').eq('organization_id', orgId).order('sort').order('label'),
    supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name'),
    colleagues(orgId),
  ]);
  for (const r of [types, sections, fields, values, branches]) if (r.error) throw r.error;
  const byList = new Map<string, { id: string; key: string; label: string; active: boolean }[]>();
  for (const v of values.data!) {
    const list = byList.get(v.list_id) ?? [];
    list.push({ id: v.id, key: v.key, label: localName(locale, v.label, v.label_hi), active: v.active });
    byList.set(v.list_id, list);
  }
  const optionsOf = (f: { type: string; list_id: string | null; core_column: string | null }): FlexOption[] => {
    if (f.type === 'branch') return branches.data!.map((b) => ({ value: b.id, label: b.name, active: b.active }));
    if (f.type === 'staff') return people.map((p) => ({ value: p.memberId, label: p.name, active: p.active }));
    if (!f.list_id) return [];
    return (byList.get(f.list_id) ?? []).map((v) => ({ value: f.core_column ? v.id : v.key, label: v.label, active: v.active }));
  };
  const allFields: (FlexField & { sectionId: string })[] = fields.data!.map((f) => ({
    id: f.id, key: f.key, label: localName(locale, f.label, f.label_hi), help: f.help, type: f.type as FlexType, required: f.required,
    locked: f.locked, core: f.core_column, options: optionsOf(f), min: f.min_value, max: f.max_value,
    typeIds: f.form_field_types.map((x) => x.type_id), showInList: f.show_in_list, searchable: f.searchable, active: f.active, sectionId: f.section_id,
  }));
  return {
    types: types.data!.map((t) => ({ id: t.id, key: t.key, name: localName(locale, t.name, t.name_hi), countsAs: t.counts_as, active: t.active })),
    sections: sections.data!.map((s) => ({
      id: s.id, key: s.key, name: localName(locale, s.name, s.name_hi), storage: s.storage as 'main' | 'single' | 'list',
      isPrivate: s.is_private, active: s.active, typeIds: s.form_section_types.map((x) => x.type_id),
      fields: allFields.filter((f) => f.sectionId === s.id),
    })),
  };
});
