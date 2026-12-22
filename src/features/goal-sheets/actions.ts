'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { goalSheetSchema } from './schema';

/** Saves the sheet and its goals together: changed goals are updated, new ones added, and missing ones removed. */
export const saveGoalSheetAction = action({ permission: 'program.beneficiary.edit', schema: goalSheetSchema }, async ({ id, beneficiary_id, goals, ...v }, ctx) => {
  let sheetId = id;
  if (id) must(await ctx.supabase.from('goal_sheets').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  else {
    const res = await ctx.supabase.from('goal_sheets').insert({ organization_id: ctx.orgId, beneficiary_id: beneficiary_id!, ...v }).select('id').single();
    check(res);
    sheetId = res.data!.id;
  }
  const kept = goals.filter((g) => g.id).map((g) => g.id!);
  if (id) {
    let remove = ctx.supabase.from('goals').delete().eq('sheet_id', id);
    if (kept.length) remove = remove.not('id', 'in', `(${kept.join(',')})`);
    check(await remove);
  }
  for (const [i, { id: goalId, ...g }] of goals.entries()) {
    if (goalId) must(await ctx.supabase.from('goals').update({ ...g, sort: i + 1 }).eq('id', goalId).eq('sheet_id', sheetId!).select('id').maybeSingle());
    else check(await ctx.supabase.from('goals').insert({ organization_id: ctx.orgId, sheet_id: sheetId!, ...g, sort: i + 1 }));
  }
  revalidatePath('/program/goal-sheets', 'layout');
  return sheetId!;
});
