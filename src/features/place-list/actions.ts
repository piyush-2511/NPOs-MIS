'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkUnique, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { placeChildrenSchema, placeSchema } from './schema';

const LEVELS = ['state', 'district', 'block', 'panchayat', 'village'] as const;

export const savePlaceAction = action({ permission: 'admin.places', schema: placeSchema }, async ({ id, parent_id, ...rest }, ctx) => {
  if (id) {
    // The level and the place above stay as they were; only the names, code and on/off change.
    const res = await ctx.supabase.from('places').update(rest).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    checkUnique(res, 'name');
    if (!res.data) throw new ActionError('notFound');
  } else {
    let level: (typeof LEVELS)[number] = 'state';
    if (parent_id) {
      const parent = must(await ctx.supabase.from('places').select('level').eq('id', parent_id).eq('organization_id', ctx.orgId).maybeSingle());
      const next = LEVELS[LEVELS.indexOf(parent.level as (typeof LEVELS)[number]) + 1];
      if (!next) throw new ActionError('invalid', undefined, { name: 'placeParent' });
      level = next;
    }
    checkUnique(await ctx.supabase.from('places').insert({ organization_id: ctx.orgId, parent_id, level, ...rest }), 'name');
  }
  revalidatePath('/admin/places');
  return true;
});

/** For place pickers: the active places under one place, or the states. */
export const placeChildrenAction = action({ schema: placeChildrenSchema }, async ({ parent_id }, ctx) => {
  let q = ctx.supabase.from('places').select('id, name, name_hi, level').eq('organization_id', ctx.orgId).eq('active', true);
  q = parent_id ? q.eq('parent_id', parent_id) : q.is('parent_id', null);
  const { data, error } = await q.order('name').limit(2000);
  check({ error });
  return data ?? [];
});
