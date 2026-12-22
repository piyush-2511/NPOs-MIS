'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { action, check, must } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { buildExport } from '@/lib/export/build';
import type { ResolvedField } from '@/lib/fields/types';
import { parseListQuery } from '@/lib/views/filters';
import { searchBeneficiaries } from '@/features/beneficiaries/queries';
import {
  attendanceSchema,
  availSchema,
  cancelSchema,
  catalogueSchema,
  exportSchedulesSchema,
  peopleSearchSchema,
  providerSchema,
  rescheduleSchema,
  scheduleSchema,
  sessionSchema,
} from './schema';
import { SCHEDULE_SORTS, listSchedules } from './queries';

const MODULE = 'program';
const refresh = (beneficiaryIds: string[] = []) => {
  for (const p of ['/program/services', '/program/services/scheduled', '/program/services/availed', '/program/services/sessions']) revalidatePath(p);
  for (const id of beneficiaryIds) revalidatePath(`/program/beneficiaries/${id}`);
};

export const saveCatalogueAction = action({ permission: 'program.catalogue.manage', module: MODULE, schema: catalogueSchema }, async (input, ctx) => {
  const values = {
    code: input.code,
    name_en: input.nameEn,
    name_hi: input.nameHi || null,
    category: input.category,
    unit: input.unit,
    description: input.description || null,
    program_ids: input.programIds,
    active: input.active,
  };
  if (input.serviceId) check(await ctx.supabase.from('services_catalogue').update(values).eq('id', input.serviceId).eq('organization_id', ctx.orgId));
  else check(await ctx.supabase.from('services_catalogue').insert({ organization_id: ctx.orgId, ...values }));
  revalidatePath('/admin/services-catalogue');
  return null;
});

export const saveProviderAction = action({ permission: 'program.catalogue.manage', module: MODULE, schema: providerSchema }, async (input, ctx) => {
  const values = {
    name: input.name,
    kind: input.kind,
    member_id: input.memberId || null,
    phone: input.phone || null,
    email: input.email || null,
    service_ids: input.serviceIds,
    active: input.active,
  };
  if (input.providerId) check(await ctx.supabase.from('service_providers').update(values).eq('id', input.providerId).eq('organization_id', ctx.orgId));
  else check(await ctx.supabase.from('service_providers').insert({ organization_id: ctx.orgId, ...values }));
  revalidatePath('/program/services/providers');
  return null;
});

/** Schedule a service for one person or many at once (bulk scheduling). */
export const scheduleServiceAction = action(
  { permission: 'program.service.manage', module: MODULE, schema: scheduleSchema, audit: (i) => ({ action: 'program.services_scheduled', note: String(i.beneficiaryIds.length) }) },
  async (input, ctx) => {
    const rows = [...new Set(input.beneficiaryIds)].map((beneficiary_id) => ({
      organization_id: ctx.orgId,
      beneficiary_id,
      program_id: input.programId,
      service_id: input.serviceId,
      provider_id: input.providerId || null,
      scheduled_on: input.scheduledOn,
      quantity: input.quantity,
      notes: input.notes || null,
    }));
    check(await ctx.supabase.from('service_schedules').insert(rows));
    refresh(input.beneficiaryIds.length <= 5 ? input.beneficiaryIds : []);
    return { count: rows.length };
  },
);

/** Record a service as availed: an existing scheduled row, or a new one given on the spot. */
export const availServiceAction = action({ permission: 'program.service.manage', module: MODULE, schema: availSchema }, async (input, ctx) => {
  let id = input.scheduleId;
  if (!id) {
    id = must(
      await ctx.supabase
        .from('service_schedules')
        .insert({
          organization_id: ctx.orgId,
          beneficiary_id: input.beneficiaryId,
          program_id: input.programId,
          service_id: input.serviceId,
          provider_id: input.providerId || null,
          scheduled_on: input.availedOn,
          quantity: input.quantity,
        })
        .select('id')
        .single(),
    ).id;
  }
  const row = must(
    await ctx.supabase
      .from('service_schedules')
      .update({
        status: 'availed',
        availed_on: input.availedOn,
        quantity: input.quantity,
        outcome: input.outcome || null,
        outcome_rating: input.outcomeRating || null,
        provider_id: input.providerId || null,
      })
      .eq('id', id)
      .eq('status', 'scheduled')
      .select('id')
      .maybeSingle(),
  );
  refresh([input.beneficiaryId]);
  return { id: row.id };
});

export const cancelServiceAction = action({ permission: 'program.service.manage', module: MODULE, schema: cancelSchema }, async (input, ctx) => {
  const row = must(
    await ctx.supabase
      .from('service_schedules')
      .update({ status: 'cancelled', cancel_reason: input.reason })
      .eq('id', input.scheduleId)
      .eq('status', 'scheduled')
      .select('beneficiary_id')
      .maybeSingle(),
  );
  refresh([row.beneficiary_id]);
  return null;
});

export const rescheduleServiceAction = action({ permission: 'program.service.manage', module: MODULE, schema: rescheduleSchema }, async (input, ctx) => {
  const id = check(await ctx.supabase.rpc('reschedule_service', { p_schedule: input.scheduleId, p_new_date: input.newDate, p_reason: input.reason || null }));
  refresh();
  return { id };
});

export const saveSessionAction = action({ permission: 'program.service.manage', module: MODULE, schema: sessionSchema }, async (input, ctx) => {
  const values = {
    program_id: input.programId,
    service_id: input.serviceId,
    provider_id: input.providerId || null,
    branch_id: input.branchId || null,
    batch_id: input.batchId || null,
    place_id: input.placeId || null,
    title: input.title,
    session_date: input.sessionDate,
    start_time: input.startTime || null,
    capacity: input.capacity ?? null,
    status: input.status,
    notes: input.notes || null,
  };
  let id = input.sessionId;
  if (id) check(await ctx.supabase.from('service_sessions').update(values).eq('id', id).eq('organization_id', ctx.orgId));
  else id = must(await ctx.supabase.from('service_sessions').insert({ organization_id: ctx.orgId, ...values }).select('id').single()).id;
  refresh();
  return { id };
});

/** Attendance; 'present' also records the service as availed for that person (database function). */
export const markAttendanceAction = action({ permission: 'program.service.manage', module: MODULE, schema: attendanceSchema }, async (input, ctx) => {
  check(await ctx.supabase.rpc('mark_attendance', { p_session: input.sessionId, p_beneficiary: input.beneficiaryId, p_status: input.status }));
  revalidatePath('/program/services/sessions');
  return null;
});

export const searchPeopleAction = action({ permission: 'program.beneficiary.view', module: MODULE, schema: peopleSearchSchema, allowReadOnly: true }, async (input, ctx) => {
  if (input.q.length < 2 && !input.programId) throw new ActionError('invalid');
  return searchBeneficiaries(ctx.orgId, input.q, input.programId, 50);
});

const field = (key: string, label: string, type: ResolvedField['type'] = 'text'): ResolvedField => ({
  key,
  label,
  labels: { en: label, hi: label },
  defaultLabel: label,
  type,
  builtin: true,
  locked: false,
  column: key,
  showInTable: true,
  filterable: false,
  required: false,
  section: 'main',
  sortOrder: 0,
  options: [],
  importable: false,
  unique: false,
});

export const exportSchedulesAction = action(
  { permission: 'data.export', module: MODULE, schema: exportSchedulesSchema, allowReadOnly: true, audit: (i) => ({ action: 'program.services_exported', note: i.format }) },
  async (input, ctx) => {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const q = parseListQuery(new URLSearchParams(input.query), { filters: ['status', 'program', 'service', 'date'], sorts: SCHEDULE_SORTS });
    const { rows } = await listSchedules(ctx.orgId, { ...q, page: 1, size: 20000 }, input.view === 'all' ? undefined : input.view);
    return buildExport({
      title: t('services.title'),
      baseName: 'services',
      fields: [
        field('code', t('beneficiaries.code')),
        field('person', t('beneficiaries.name')),
        field('service', t('services.service')),
        field('program', t('beneficiaries.program')),
        field('scheduled', t('services.scheduledOn'), 'date'),
        field('availed', t('services.availedOn'), 'date'),
        field('status', t('services.status')),
        field('outcome', t('services.outcome')),
      ],
      rows: rows.map((r) => ({
        code: r.person?.code ?? '',
        person: r.person?.name ?? '',
        service: (locale === 'hi' && r.serviceNameHi) || r.serviceName,
        program: r.programName,
        scheduled: r.scheduledOn,
        availed: r.availedOn,
        status: t(`serviceStatuses.${r.status}`),
        outcome: r.outcome ?? '',
      })),
      locale,
      format: input.format,
      orgName: ctx.org.organization.name,
    });
  },
);
