'use server';

import { revalidatePath } from 'next/cache';
import { action, check } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { childrenSchema, renamePlaceSchema, resolveSuggestionSchema, searchPlacesSchema, suggestPlaceSchema } from './schema';
import { listChildren } from './queries';

/** Read actions for the place picker (every member may read the directory). */
export const placeChildrenAction = action({ schema: childrenSchema, allowReadOnly: true }, async (input, ctx) =>
  listChildren(ctx.orgId, input.parentId),
);

export const searchPlacesAction = action({ schema: searchPlacesSchema, allowReadOnly: true }, async (input, ctx) => {
  const { data } = await ctx.supabase.rpc('match_places', {
    p_org: ctx.orgId,
    p_q: input.q,
    p_parent: input.parentId ?? null,
    p_level: input.level ?? null,
    p_limit: 10,
  });
  return (data ?? [])
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((p) => ({ id: p.id, name: p.name, nameHi: p.name_hi, level: p.level, path: p.path, score: p.score }));
});

export const suggestPlaceAction = action(
  { permission: 'places.suggest', schema: suggestPlaceSchema, audit: 'places.suggested' },
  async (input, ctx) => {
    const { data: parent } = await ctx.supabase.from('places').select('level').eq('id', input.parentId).maybeSingle();
    if (!parent) throw new ActionError('notFound');
    const order = ['state', 'district', 'block', 'panchayat', 'village'];
    if (order.indexOf(input.level) <= order.indexOf(parent.level)) throw new ActionError('invalid', undefined, { level: 'levelInvalid' });
    check(
      await ctx.supabase.from('place_suggestions').insert({
        organization_id: ctx.orgId,
        parent_id: input.parentId,
        level: input.level,
        name: input.name,
        name_hi: input.nameHi || null,
        note: input.note || null,
        created_by: ctx.user.id,
      }),
    );
    revalidatePath('/admin/places');
    return null;
  },
);

export const resolveSuggestionAction = action(
  { permission: 'places.manage', schema: resolveSuggestionSchema, audit: (i) => ({ action: { approve: 'places.approved', merge: 'places.merged', reject: 'places.rejected' }[i.decision], rowId: i.suggestionId, table: 'place_suggestions' }) },
  async (input, ctx) => {
    const id = check(
      await ctx.supabase.rpc('resolve_place_suggestion', {
        p_suggestion: input.suggestionId,
        p_decision: input.decision,
        p_merge_into: input.mergeInto ?? null,
      }),
    );
    revalidatePath('/admin/places');
    return { placeId: id };
  },
);

export const renamePlaceAction = action({ permission: 'places.manage', schema: renamePlaceSchema }, async (input, ctx) => {
  check(
    await ctx.supabase
      .from('places')
      .update({ name: input.name, name_hi: input.nameHi || null })
      .eq('id', input.placeId)
      .eq('organization_id', ctx.orgId),
  );
  revalidatePath('/admin/places');
  return null;
});
