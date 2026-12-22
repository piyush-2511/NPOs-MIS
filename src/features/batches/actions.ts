'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { batchSchema, completeSchema, membersSchema } from './schema';

const MODULE = 'program';
const refresh = (id?: string) => {
  revalidatePath('/program/batches');
  if (id) revalidatePath(`/program/batches/${id}`);
};

export const saveBatchAction = action({ permission: 'program.batches.manage', module: MODULE, schema: batchSchema }, async (input, ctx) => {
  const values = {
    program_id: input.programId,
    code: input.code,
    name: input.name,
    branch_id: input.branchId || null,
    place_id: input.placeId || null,
    facilitator_member_id: input.facilitatorMemberId || null,
    start_date: input.startDate,
    end_date: input.endDate || null,
    capacity: input.capacity ?? null,
    schedule_note: input.scheduleNote || null,
    min_attendance_pct: input.minAttendancePct,
    status: input.status,
  };
  let id = input.batchId;
  if (id) check(await ctx.supabase.from('batches').update(values).eq('id', id).eq('organization_id', ctx.orgId));
  else id = must(await ctx.supabase.from('batches').insert({ organization_id: ctx.orgId, ...values }).select('id').single()).id;
  refresh(id);
  return { id };
});

/** Add or remove people. Capacity is checked; people must already be visible to the user (scope). */
export const saveMembersAction = action({ permission: 'program.batches.manage', module: MODULE, schema: membersSchema }, async (input, ctx) => {
  const { data: b } = await ctx.supabase.from('batches').select('capacity, batch_members(count)').eq('id', input.batchId).maybeSingle();
  if (!b) throw new ActionError('notFound');
  const now = (b.batch_members as unknown as { count: number }[])?.[0]?.count ?? 0;
  if (b.capacity && now + input.add.length - input.remove.length > b.capacity) throw new ActionError('batchFull');
  if (input.add.length)
    check(
      await ctx.supabase
        .from('batch_members')
        .upsert(input.add.map((beneficiary_id) => ({ organization_id: ctx.orgId, batch_id: input.batchId, beneficiary_id })), { onConflict: 'batch_id,beneficiary_id', ignoreDuplicates: true }),
    );
  if (input.remove.length) check(await ctx.supabase.from('batch_members').delete().eq('batch_id', input.batchId).in('beneficiary_id', input.remove));
  refresh(input.batchId);
  return { added: input.add.length, removed: input.remove.length };
});

/** Close the batch: members at or above the minimum attendance are completed, the rest dropped. */
export const completeBatchAction = action({ permission: 'program.batches.manage', module: MODULE, schema: completeSchema, audit: 'program.batch_completed' }, async (input, ctx) => {
  const { data: b } = await ctx.supabase.from('batches').select('min_attendance_pct, end_date').eq('id', input.batchId).maybeSingle();
  if (!b) throw new ActionError('notFound');
  const { data: att } = await ctx.supabase.rpc('batch_attendance', { p_batch: input.batchId });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const done = (att ?? []).filter((a) => Number(a.pct) >= b.min_attendance_pct).map((a) => a.beneficiary_id);
  const dropped = (att ?? []).filter((a) => Number(a.pct) < b.min_attendance_pct).map((a) => a.beneficiary_id);
  if (done.length) check(await ctx.supabase.from('batch_members').update({ status: 'completed', left_on: b.end_date ?? today }).eq('batch_id', input.batchId).in('beneficiary_id', done));
  if (dropped.length) check(await ctx.supabase.from('batch_members').update({ status: 'dropped', left_on: b.end_date ?? today }).eq('batch_id', input.batchId).in('beneficiary_id', dropped));
  check(await ctx.supabase.from('batches').update({ status: 'completed', end_date: b.end_date ?? today }).eq('id', input.batchId));
  refresh(input.batchId);
  return { completed: done.length, dropped: dropped.length };
});
