'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkUnique, keyIsMade, must, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { fieldSchema, isNumber, listSchema, sectionSchema, seriesSchema, sortSchema, statusSchema, typeSchema, valueSchema, type SetupTable } from './schema';

const permission = 'admin.parameters';
const done = () => revalidatePath('/admin/parameters', 'layout');

/** The place after the last row, so a new one is added at the end. */
async function lastPlace(ctx: ActionContext, table: SetupTable, column: 'entity' | 'list_id' | 'section_id', value: string) {
  // The four tables have the same `sort` column, but the generated types cannot see that for a table chosen at run time.
  const rows = ctx.supabase.from(table as 'form_fields').select('sort').eq('organization_id', ctx.orgId).eq(column as 'section_id', value);
  const { data, error } = await rows.order('sort', { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return (data?.sort ?? 0) + 10;
}

export const saveTypeAction = action({ permission, schema: typeSchema }, async ({ id, entity, ...values }, ctx) => {
  const res = id
    ? await ctx.supabase.from('record_types').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('record_types').insert(keyIsMade({ organization_id: ctx.orgId, entity, ...values, sort: await lastPlace(ctx, 'record_types', 'entity', entity) })).select('id').single();
  checkUnique(res, 'name');
  must(res);
  done();
  return null;
});

/** Nothing is deleted here: a type, tab, field or value is hidden, so records that use it still make sense. */
export const setSetupStatusAction = action({ permission, schema: statusSchema }, async ({ table, id, active }, ctx) => {
  if (table === 'record_types' && !active) {
    const { entity } = must(await ctx.supabase.from('record_types').select('entity').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle());
    const others = await ctx.supabase.from('record_types').select('id', { count: 'exact', head: true }).eq('organization_id', ctx.orgId).eq('entity', entity).eq('active', true).neq('id', id);
    check(others);
    if (!others.count) throw new ActionError('keepOneType');
  }
  const res = await ctx.supabase.from(table).update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  if (res.error?.code === '22023') throw new ActionError(table === 'lookup_values' ? 'keepOneBehaviour' : 'neededByApp');
  if (res.error?.code === '23505') throw new ActionError('conflict');
  must(res);
  done();
  return null;
});

export const sortSetupAction = action({ permission, schema: sortSchema }, async ({ table, ids }, ctx) => {
  check(await ctx.supabase.rpc('sort_setup', { p_table: table, p_ids: ids }));
  done();
  return null;
});

export const saveSectionAction = action({ permission, schema: sectionSchema }, async ({ id, entity, storage = 'single', types, ...values }, ctx) => {
  if (storage === 'main') values.is_private = false;
  const res = id
    ? await ctx.supabase.from('form_sections').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('form_sections')
        .insert(keyIsMade({ organization_id: ctx.orgId, entity, storage, ...values, sort: await lastPlace(ctx, 'form_sections', 'entity', entity) })).select('id').single();
  check(res);
  check(await ctx.supabase.rpc('set_section_types', { p_section: must(res).id, p_types: types }));
  done();
  return null;
});

export const saveFieldAction = action({ permission, schema: fieldSchema }, async ({ id, entity, type, list_id, list_name, types, ...values }, ctx) => {
  let fieldId = id;
  if (id) {
    const now = must(await ctx.supabase.from('form_fields').select('type, locked').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle());
    if (!isNumber(now.type)) values.min_value = values.max_value = null;
    // The app needs a locked field filled in for every type. The form does not offer these boxes for it.
    if (now.locked) values.required = true;
    must(await ctx.supabase.from('form_fields').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
    if (now.locked) {
      done();
      return null;
    }
  } else {
    if (!isNumber(type!)) values.min_value = values.max_value = null;
    let list: string | null = list_id || null;
    if (list === 'new') {
      const added = await ctx.supabase.from('lookup_lists').insert(keyIsMade({ organization_id: ctx.orgId, name: list_name! })).select('id').single();
      list = must(added).id;
    }
    const sort = await lastPlace(ctx, 'form_fields', 'section_id', values.section_id);
    fieldId = must(await ctx.supabase.from('form_fields').insert(keyIsMade({ organization_id: ctx.orgId, entity, type: type!, list_id: list, ...values, sort })).select('id').single()).id;
  }
  check(await ctx.supabase.rpc('set_field_types', { p_field: fieldId!, p_types: types }));
  done();
  return null;
});

export const saveListAction = action({ permission, schema: listSchema }, async ({ id, ...values }, ctx) => {
  const res = id
    ? await ctx.supabase.from('lookup_lists').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('lookup_lists').insert(keyIsMade({ organization_id: ctx.orgId, ...values })).select('id').single();
  check(res);
  done();
  return { id: must(res).id };
});

export const saveValueAction = action({ permission, schema: valueSchema }, async ({ id, list_id, behaviour, ...values }, ctx) => {
  if (!id) {
    const list = must(await ctx.supabase.from('lookup_lists').select('behaviours').eq('id', list_id).eq('organization_id', ctx.orgId).maybeSingle());
    if (list.behaviours.length && !list.behaviours.includes(behaviour ?? '')) throw new ActionError('invalid', undefined, { behaviour: 'required' });
  }
  const res = id
    ? await ctx.supabase.from('lookup_values').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('lookup_values')
        .insert(keyIsMade({ organization_id: ctx.orgId, list_id, behaviour, ...values, sort: await lastPlace(ctx, 'lookup_values', 'list_id', list_id) })).select('id').single();
  checkUnique(res, 'label');
  must(res);
  done();
  return null;
});

export const saveSeriesAction = action({ permission, schema: seriesSchema }, async ({ key, ...values }, ctx) => {
  const now = must(await ctx.supabase.from('number_series').select('next_value').eq('key', key).eq('organization_id', ctx.orgId).maybeSingle());
  if (values.next_value < now.next_value) throw new ActionError('invalid', undefined, { next_value: 'numberBack' });
  must(await ctx.supabase.from('number_series').update(values).eq('key', key).eq('organization_id', ctx.orgId).select('key').maybeSingle());
  done();
  return null;
});
