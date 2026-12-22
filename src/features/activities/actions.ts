'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { action, check, must } from '@/lib/legacy/action';
import { buildExport } from '@/lib/export/build';
import type { ResolvedField } from '@/lib/fields/types';
import { parseListQuery } from '@/lib/views/filters';
import { activitySchema, exportActivitiesSchema, participantsSchema } from './schema';
import { ACTIVITY_SORTS, listActivities } from './queries';

const MODULE = 'program';

export const saveActivityAction = action({ permission: 'program.activity.manage', module: MODULE, schema: activitySchema }, async (input, ctx) => {
  const values = {
    name: input.name,
    program_id: input.programId,
    branch_id: input.branchId || null,
    provider_id: input.providerId || null,
    department_key: input.departmentKey || null,
    activity_type: input.activityType,
    start_date: input.startDate,
    end_date: input.endDate || null,
    place_id: input.placeId || null,
    donor_ref: input.donorRef || null,
    description: input.description || null,
    status: input.status,
    male_count: input.maleCount ?? null,
    female_count: input.femaleCount ?? null,
    other_count: input.otherCount ?? null,
    document_ids: input.documentIds,
  };
  let id = input.activityId;
  if (id) check(await ctx.supabase.from('activities').update(values).eq('id', id).eq('organization_id', ctx.orgId));
  else id = must(await ctx.supabase.from('activities').insert({ organization_id: ctx.orgId, ...values }).select('id').single()).id;
  revalidatePath('/program/activities');
  revalidatePath(`/program/activities/${id}`);
  return { id };
});

/** Add and remove registered participants (picked by search or by program list). */
export const saveParticipantsAction = action({ permission: 'program.activity.manage', module: MODULE, schema: participantsSchema }, async (input, ctx) => {
  if (input.add.length)
    check(
      await ctx.supabase
        .from('activity_participants')
        .upsert(
          input.add.map((beneficiary_id) => ({ organization_id: ctx.orgId, activity_id: input.activityId, beneficiary_id })),
          { onConflict: 'activity_id,beneficiary_id', ignoreDuplicates: true },
        ),
    );
  if (input.remove.length)
    check(await ctx.supabase.from('activity_participants').delete().eq('activity_id', input.activityId).in('beneficiary_id', input.remove));
  revalidatePath(`/program/activities/${input.activityId}`);
  return { added: input.add.length, removed: input.remove.length };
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

export const exportActivitiesAction = action(
  { permission: 'data.export', module: MODULE, schema: exportActivitiesSchema, allowReadOnly: true, audit: (i) => ({ action: 'program.activities_exported', note: i.format }) },
  async (input, ctx) => {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const q = parseListQuery(new URLSearchParams(input.query), { filters: ['program', 'type', 'status', 'date'], sorts: ACTIVITY_SORTS });
    const { rows } = await listActivities(ctx.orgId, { ...q, page: 1, size: 10000 });
    return buildExport({
      title: t('activities.title'),
      baseName: 'activities',
      fields: [
        field('date', t('activities.startDate'), 'date'),
        field('name', t('activities.name')),
        field('program', t('beneficiaries.program')),
        field('place', t('activities.place')),
        field('registered', t('activities.registered'), 'number'),
        field('others', t('activities.unregistered'), 'number'),
        field('status', t('activities.status')),
      ],
      rows: rows.map((r) => ({
        date: r.startDate,
        name: r.name,
        program: r.programName,
        place: r.placePath ?? '',
        registered: r.registered,
        others: r.unregistered,
        status: t(`activityStatuses.${r.status}`),
      })),
      locale,
      format: input.format,
      orgName: ctx.org.organization.name,
    });
  },
);
