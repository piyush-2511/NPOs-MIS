'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, checkUnique, must, type ActionContext } from '@/lib/actions/action';
import { formatDate } from '@/lib/i18n/format';
import { notify, usersWho } from '@/lib/notify';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { decideSchema, holidaySchema, hrSettingsSchema, leaveSchema, leaveTypeSchema, noteSchema } from './schema';
import { rowSchema } from '@/features/employees/schema';

const done = () => {
  revalidatePath('/hr', 'layout');
  revalidatePath('/me');
};

export const saveHolidayAction = action({ permission: 'hr.setup', schema: holidaySchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('holidays').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('holidays').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkUnique(res, 'name', 'holidayTwice');
  must(res);
  done();
  return true;
});
export const deleteHolidayAction = action({ permission: 'hr.setup', schema: rowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('holidays').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

export const saveLeaveTypeAction = action({ permission: 'hr.setup', schema: leaveTypeSchema }, async ({ id, paid, counts_every_day, active, ...v }, ctx) => {
  // Paid and "counts every day" stay as they are: they decide what past leave means.
  const res = id ? await ctx.supabase.from('leave_types').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('leave_types').insert({ organization_id: ctx.orgId, ...v, paid, counts_every_day }).select('id').single();
  checkUnique(res, 'name');
  must(res);
  done();
  return true;
});

export const saveHrSettingsAction = action({ permission: 'hr.setup', schema: hrSettingsSchema }, async (v, ctx) => {
  must(await ctx.supabase.from('hr_settings').update({ ...v, weekly_off: [...new Set(v.weekly_off)].sort() }).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  done();
  return true;
});

/** The facts of a request for a message. Read with the server key: the sender may not see the staff file. */
async function facts(ctx: ActionContext, id: string) {
  const { data } = await supabaseAdmin().from('leave_requests')
    .select('starts_on, ends_on, employee:employees!inner(name, member:organization_members(user_id)), type:leave_types!inner(name)').eq('id', id).eq('organization_id', ctx.orgId).single();
  return data && { user: data.employee.member?.user_id ?? null, values: { name: data.employee.name, type: data.type.name, from: formatDate(data.starts_on), to: formatDate(data.ends_on) } };
}

/** Own leave, or leave for someone else: the database knows who may do which. Gives the number of days back. */
export const saveLeaveAction = action({ schema: leaveSchema }, async ({ id, employee_id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('leave_requests').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id, days').maybeSingle()
    : await ctx.supabase.from('leave_requests').insert({ organization_id: ctx.orgId, employee_id, ...v }).select('id, days').single();
  checkField(res);
  const row = must(res);
  if (!id) {
    const f = await facts(ctx, row.id);
    if (f) await notify({ orgId: ctx.orgId, to: await usersWho(ctx.orgId, 'hr.leave.approve'), from: ctx.user.id, key: 'leaveAsked', values: f.values, link: '/hr/leave', namespace: 'hr.notes' });
  }
  done();
  return row.days;
});

export const decideLeaveAction = action({ permission: 'hr.leave.approve', schema: decideSchema }, async ({ id, approve, note }, ctx) => {
  check(await ctx.supabase.rpc('decide_leave', { p_request: id, p_approve: approve, p_note: note ?? undefined }));
  const f = await facts(ctx, id);
  if (f) await notify({ orgId: ctx.orgId, to: [f.user], from: ctx.user.id, key: approve ? 'leaveApproved' : 'leaveRejected', values: { ...f.values, note: note ?? '' }, link: '/me', namespace: 'hr.notes' });
  done();
  return true;
});

export const cancelLeaveAction = action({ schema: noteSchema }, async ({ id, note }, ctx) => {
  check(await ctx.supabase.rpc('cancel_leave', { p_request: id, p_note: note ?? undefined }));
  const f = await facts(ctx, id);
  if (f) await notify({ orgId: ctx.orgId, to: f.user === ctx.user.id ? await usersWho(ctx.orgId, 'hr.leave.approve') : [f.user], from: ctx.user.id, key: 'leaveCancelled', values: f.values, link: f.user === ctx.user.id ? '/hr/leave' : '/me', namespace: 'hr.notes' });
  done();
  return true;
});
