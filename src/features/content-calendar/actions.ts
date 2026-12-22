'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, check, checkField, checkUnique, must } from '@/lib/actions/action';
import { id } from '@/lib/forms/zod';
import { daySchema, postSchema } from './schema';

const done = () => revalidatePath('/marketing', 'layout');

export const savePostAction = action({ permission: 'marketing.content.edit', schema: postSchema }, async ({ id, photos, ...v }, ctx) => {
  const res = id
    ? await ctx.supabase.from('content_posts').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('content_posts').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkField(res);
  const post = must(res).id;
  const set = await ctx.supabase.rpc('set_post_photos', { p_post: post, p_ids: photos });
  // A new post without its photos would be left behind, and a second try would make another one.
  if (set.error && !id) await ctx.supabase.from('content_posts').delete().eq('id', post);
  check(set);
  done();
  return post;
});

export const deletePostAction = action({ permission: 'marketing.content.edit', schema: z.object({ id }) }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('content_posts').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

export const saveDayAction = action({ permission: 'marketing.content.edit', schema: daySchema }, async ({ id, ...v }, ctx) => {
  const res = id
    ? await ctx.supabase.from('special_days').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('special_days').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkUnique(res, 'name');
  must(res);
  done();
  return true;
});
export const setDayAction = action({ permission: 'marketing.content.edit', schema: z.object({ id, active: z.boolean() }) }, async ({ id, active }, ctx) => {
  must(await ctx.supabase.from('special_days').update({ active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});
