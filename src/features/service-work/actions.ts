'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { cancelSchema, catalogueSchema, deliverySchema, providerSchema, scheduleSchema, sessionSchema, sessionStatusSchema } from './schema';

const forWhom = (v: { for?: 'beneficiary' | 'batch'; who?: string }) =>
  v.for === 'batch' ? { beneficiary_id: null, batch_id: v.who! } : { beneficiary_id: v.who!, batch_id: null };

/** Two services with the same code or name are refused, each under its own box. */
function uniqueCodeName(res: { error: { code?: string; message?: string } | null }) {
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, res.error.message?.includes('code') ? { code: 'codeTaken' } : { name: 'nameTaken' });
  check(res as never);
}

export const saveCatalogueAction = action({ permission: 'program.catalogue.manage', schema: catalogueSchema }, async ({ id, active, ...v }, ctx) => {
  if (id) {
    const res = await ctx.supabase.from('services').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
    uniqueCodeName(res);
    if (!res.data) throw new ActionError('notFound');
  } else uniqueCodeName(await ctx.supabase.from('services').insert({ organization_id: ctx.orgId, ...v }));
  revalidatePath('/admin/services-catalogue');
  return true;
});

export const saveProviderAction = action({ permission: 'program.catalogue.manage', schema: providerSchema }, async ({ id, active, ...v }, ctx) => {
  const res = id
    ? await ctx.supabase.from('service_providers').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('service_providers').insert({ organization_id: ctx.orgId, ...v }).select('id').maybeSingle();
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, res.error.message.includes('member') ? { member_id: 'providerTaken' } : { code: 'codeTaken' });
  check(res);
  if (!res.data) throw new ActionError('notFound');
  revalidatePath('/program/services/providers');
  return true;
});

export const saveScheduleAction = action({ permission: 'program.service.add', schema: scheduleSchema }, async ({ id, for: kind, who, ...v }, ctx) => {
  if (id) {
    must(await ctx.supabase.from('service_schedules').update(v).eq('id', id).eq('organization_id', ctx.orgId).eq('status', 'scheduled').select('id').maybeSingle());
  } else {
    check(await ctx.supabase.from('service_schedules').insert({ organization_id: ctx.orgId, ...forWhom({ for: kind, who }), ...v }));
  }
  revalidatePath('/program/services/scheduled');
  if (kind === 'beneficiary') revalidatePath(`/program/beneficiaries/${who}`);
  return true;
});

export const cancelScheduleAction = action({ permission: 'program.service.add', schema: cancelSchema }, async ({ id, cancel_reason }, ctx) => {
  must(await ctx.supabase.from('service_schedules').update({ status: 'cancelled', cancel_reason }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/program/services/scheduled');
  return true;
});

/** Records a service given. From a scheduled one, the database marks that one availed in the same step. */
export const saveDeliveryAction = action({ permission: 'program.service.add', schema: deliverySchema }, async ({ id, schedule_id, for: kind, who, ...v }, ctx) => {
  let saved: string;
  if (id) {
    saved = must(await ctx.supabase.from('service_deliveries').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()).id;
  } else {
    // With a schedule, the database copies the beneficiary or batch from it in any case.
    const target = kind && who ? forWhom({ for: kind, who }) : { beneficiary_id: null, batch_id: null };
    const res = await ctx.supabase.from('service_deliveries').insert({ organization_id: ctx.orgId, schedule_id: schedule_id ?? null, ...target, ...v }).select('id').single();
    if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { service_id: 'scheduleDone' });
    check(res);
    saved = res.data!.id;
  }
  revalidatePath('/program/services', 'layout');
  return saved;
});

export const saveSessionAction = action({ permission: 'program.service.add', schema: sessionSchema }, async ({ id, for: kind, who, ...v }, ctx) => {
  if (id) must(await ctx.supabase.from('service_sessions').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  else check(await ctx.supabase.from('service_sessions').insert({ organization_id: ctx.orgId, ...forWhom({ for: kind, who }), ...v }));
  revalidatePath('/program/services/sessions');
  return true;
});

/** "Change Session Status" for the ticked sessions. */
export const setSessionStatusAction = action({ permission: 'program.service.add', schema: sessionStatusSchema }, async ({ ids, status_id }, ctx) => {
  const res = await ctx.supabase.from('service_sessions').update({ status_id }).in('id', ids).eq('organization_id', ctx.orgId).select('id');
  check(res);
  if (res.data!.length !== ids.length) throw new ActionError('notFound');
  revalidatePath('/program/services/sessions');
  return res.data!.length;
});
