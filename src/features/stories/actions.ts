'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { action, check, checkField, must } from '@/lib/actions/action';
import { id } from '@/lib/forms/zod';
import { storySchema } from './schema';

const done = () => revalidatePath('/marketing', 'layout');

export const saveStoryAction = action({ permission: 'marketing.content.edit', schema: storySchema }, async ({ id, themes, photos, ...v }, ctx) => {
  const res = id
    ? await ctx.supabase.from('stories').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('stories').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkField(res);
  const story = must(res).id;
  const parts = await ctx.supabase.rpc('set_story_parts', { p_story: story, p_photos: photos, p_themes: themes });
  // A new story without its photos would be left behind, and a second try would make another one.
  if (parts.error && !id) await ctx.supabase.from('stories').delete().eq('id', story);
  check(parts);
  done();
  return story;
});

export const deleteStoryAction = action({ permission: 'marketing.content.edit', schema: z.object({ id }) }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('stories').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});
