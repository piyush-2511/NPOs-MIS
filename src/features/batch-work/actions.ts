'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkUnique, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { addMemberSchema, batchSchema, closeSchema, memberSchema, removeMemberSchema } from './schema';

export const saveBatchAction = action({ permission: 'program.batch.edit', schema: batchSchema }, async ({ id, coordinators, ...v }, ctx) => {
  let batchId = id;
  if (id) {
    const res = await ctx.supabase.from('batches').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    checkUnique(res, 'name');
    if (!res.data) throw new ActionError('notFound');
  } else {
    const res = await ctx.supabase.from('batches').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
    checkUnique(res, 'name');
    batchId = res.data!.id;
  }
  // The co-ordinators are written again in their order.
  const old = await ctx.supabase.from('batch_coordinators').select('member_id, sort').eq('batch_id', batchId!).order('sort');
  check(old);
  const same = old.data!.length === coordinators.length && old.data!.every((c, i) => c.member_id === coordinators[i]);
  if (!same) {
    check(await ctx.supabase.from('batch_coordinators').delete().eq('batch_id', batchId!));
    if (coordinators.length) {
      check(await ctx.supabase.from('batch_coordinators').insert(coordinators.map((member_id, i) => ({ organization_id: ctx.orgId, batch_id: batchId!, member_id, sort: i + 1 }))));
    }
  }
  revalidatePath('/program/batches', 'layout');
  return batchId!;
});

/** Closes a batch with a date and note, or opens it again when the date is empty. */
export const closeBatchAction = action({ permission: 'program.batch.edit', schema: closeSchema }, async ({ id, closed_on, close_note }, ctx) => {
  must(await ctx.supabase.from('batches').update({ closed_on, close_note: closed_on ? close_note : null }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/program/batches', 'layout');
  return true;
});

export const addMemberAction = action({ permission: 'program.batch.edit', schema: addMemberSchema }, async ({ batch_id, who, joined_on }, ctx) => {
  const res = await ctx.supabase.from('batch_members').insert({ organization_id: ctx.orgId, batch_id, beneficiary_id: who, joined_on });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { who: 'alreadyInBatch' });
  check(res);
  revalidatePath(`/program/batches/${batch_id}`);
  return true;
});

export const saveMemberAction = action({ permission: 'program.batch.edit', schema: memberSchema }, async ({ id, ...v }, ctx) => {
  const row = must(await ctx.supabase.from('batch_members').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('batch_id').maybeSingle());
  revalidatePath(`/program/batches/${row.batch_id}`);
  return true;
});

export const removeMemberAction = action({ permission: 'program.batch.edit', schema: removeMemberSchema }, async ({ id }, ctx) => {
  const row = must(await ctx.supabase.from('batch_members').delete().eq('id', id).eq('organization_id', ctx.orgId).select('batch_id').maybeSingle());
  revalidatePath(`/program/batches/${row.batch_id}`);
  return true;
});
