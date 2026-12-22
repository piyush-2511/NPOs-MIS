'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { toCsv } from '@/lib/export/csv';
import { inngest } from '@/lib/jobs/client';
import type { Json } from '@/lib/legacy/database.types';
import {
  archiveSchema,
  downloadSchema,
  linkSchema,
  listTypeSchema,
  photoEditSchema,
  photoSchema,
  reportSchema,
  reviewSchema,
  activitySearchSchema,
  scopeIdSchema,
  unlinkSchema,
} from './schema';
import { photosFor } from './queries';

const MODULE = 'media';
const refresh = (photoId?: string) => {
  revalidatePath('/media/gallery');
  if (photoId) revalidatePath(`/media/photos/${photoId}`);
};

/** Background jobs are best-effort: the upload must succeed even when the job service is unreachable. */
async function queue(name: string, data: Record<string, unknown>) {
  try {
    await inngest.send({ name, data });
  } catch (e) {
    console.error('[media] job not queued', name, (e as Error).message);
  }
}

/** Step 1 of an upload (from the phone's queue). Idempotent: the same client key returns the same report. */
export const createReportAction = action({ permission: 'media.upload', module: MODULE, schema: reportSchema }, async (input, ctx) => {
  const { data: existing } = await ctx.supabase
    .from('field_reports')
    .select('id')
    .eq('organization_id', ctx.orgId)
    .eq('client_key', input.clientKey)
    .maybeSingle();
  if (existing) return { id: existing.id };
  const { data: themes } = await ctx.supabase.from('problem_themes').select('key').eq('organization_id', ctx.orgId).in('key', input.themeKeys);
  if ((themes ?? []).length !== new Set(input.themeKeys).size) throw new ActionError('invalid', undefined, { themeKeys: 'themesInvalid' });
  const row = must(
    await ctx.supabase
      .from('field_reports')
      .insert({
        organization_id: ctx.orgId,
        client_key: input.clientKey,
        program_id: input.programId,
        place_id: input.placeId,
        activity_type: input.activityType,
        activity_id: input.activityId || null,
        report_date: input.reportDate,
        theme_keys: [...new Set(input.themeKeys)],
        what_happened: input.whatHappened,
        problem_seen: input.problemSeen || null,
        who_affected: input.whoAffected || null,
        result: input.result || null,
        language: input.language,
      })
      .select('id')
      .single(),
  );
  await queue('media/report.created', { reportId: row.id, orgId: ctx.orgId });
  refresh();
  return { id: row.id };
});

/** Step 2, once per photo after its bytes are stored. Idempotent on the photo's client key. */
export const addPhotoAction = action({ permission: 'media.upload', module: MODULE, schema: photoSchema }, async (input, ctx) => {
  const { data: existing } = await ctx.supabase.from('photos').select('id').eq('organization_id', ctx.orgId).eq('client_key', input.clientKey).maybeSingle();
  if (existing) return { id: existing.id };
  const { count } = await ctx.supabase.from('photos').select('id', { count: 'exact', head: true }).eq('report_id', input.reportId);
  if ((count ?? 0) >= 20) throw new ActionError('tooManyPhotos');
  const row = must(
    await ctx.supabase
      .from('photos')
      .insert({
        organization_id: ctx.orgId,
        report_id: input.reportId,
        client_key: input.clientKey,
        file_id: input.fileId,
        thumb_file_id: input.thumbFileId,
        consent: input.consent,
        children_present: input.childrenPresent,
        beneficiary_id: input.beneficiaryId ?? null,
        caption: input.caption || null,
        taken_at: input.takenAt ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        width: input.width ?? null,
        height: input.height ?? null,
      })
      .select('id')
      .single(),
  );
  await queue('media/photos.added', { photoIds: [row.id], orgId: ctx.orgId });
  return { id: row.id };
});

/** Accept the AI-improved report (as is or edited) or reject it. Staff text is never touched. */
export const reviewReportAction = action(
  { permission: 'media.review', module: MODULE, schema: reviewSchema, audit: (i) => ({ action: `media.report_${i.decision}ed`, table: 'field_reports', rowId: i.reportId }) },
  async (input, ctx) => {
    check(
      await ctx.supabase.rpc('review_field_report', {
        p_report: input.reportId,
        p_decision: input.decision,
        p_report_json: input.decision === 'accept' ? (input.report as Json) : null,
      }),
    );
    refresh();
    return null;
  },
);

export const updatePhotoAction = action({ module: MODULE, schema: photoEditSchema }, async (input, ctx) => {
  check(
    await ctx.supabase
      .from('photos')
      .update({ consent: input.consent, children_present: input.childrenPresent, caption: input.caption || null, beneficiary_id: input.beneficiaryId ?? null })
      .eq('id', input.photoId)
      .eq('organization_id', ctx.orgId),
  );
  refresh(input.photoId);
  return null;
});

export const archivePhotosAction = action({ permission: 'media.review', module: MODULE, schema: archiveSchema, audit: (i) => ({ action: 'media.photos_archived', note: String(i.photoIds.length) }) }, async (input, ctx) => {
  check(await ctx.supabase.from('photos').update({ status: 'archived' }).in('id', input.photoIds).eq('organization_id', ctx.orgId));
  refresh();
  return null;
});

/** Attach photos to an activity as evidence (Program › Activity shows them). */
export const linkToActivityAction = action({ module: MODULE, schema: linkSchema }, async (input, ctx) => {
  if (!ctx.can('media.review') && !ctx.can('program.activity.manage')) throw new ActionError('forbidden');
  const { data: act } = await ctx.supabase.from('activities').select('id').eq('id', input.activityId).eq('organization_id', ctx.orgId).maybeSingle();
  if (!act) throw new ActionError('notFound');
  check(
    await ctx.supabase
      .from('photo_links')
      .upsert(
        input.photoIds.map((photo_id) => ({ organization_id: ctx.orgId, photo_id, kind: 'activity' as const, ref_id: input.activityId })),
        { onConflict: 'photo_id,kind,ref_id', ignoreDuplicates: true },
      ),
  );
  refresh();
  revalidatePath(`/program/activities/${input.activityId}`);
  return { count: input.photoIds.length };
});

export const unlinkActivityAction = action({ module: MODULE, schema: unlinkSchema }, async (input, ctx) => {
  check(await ctx.supabase.from('photo_links').delete().eq('photo_id', input.photoId).eq('kind', 'activity').eq('ref_id', input.activityId));
  refresh(input.photoId);
  return null;
});

/** Admin → Activity types / Problem themes. */
export const saveListItemAction = action({ permission: 'media.manage', module: MODULE, schema: listTypeSchema }, async (input, ctx) => {
  const table = input.kind === 'activity' ? 'activity_types' : 'problem_themes';
  const values = { name_en: input.nameEn, name_hi: input.nameHi || null, color: input.color.toUpperCase(), active: input.active, sort_order: input.sortOrder };
  if (input.id) check(await ctx.supabase.from(table).update(values).eq('id', input.id).eq('organization_id', ctx.orgId));
  else check(await ctx.supabase.from(table).insert({ organization_id: ctx.orgId, key: input.key, ...values }));
  revalidatePath(input.kind === 'activity' ? '/admin/activity-types' : '/admin/problem-themes');
  return null;
});

const safe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 60) || '_';

/**
 * Structured download: for the chosen photos, the folder each goes into (Program/District/Panchayat/Village), its file
 * name, and a metadata CSV. The browser then fetches the images and builds the zip, so large downloads never pass
 * through the app server.
 */
export const downloadManifestAction = action(
  { permission: 'media.download', module: MODULE, schema: downloadSchema, allowReadOnly: true, audit: (i) => ({ action: 'media.downloaded', note: String(i.photoIds.length) }) },
  async (input, ctx) => {
    const { data } = await ctx.supabase
      .from('photos')
      .select(
        'id, file_id, consent, children_present, caption, taken_at, report:field_reports(report_date, activity_type, theme_keys, what_happened, program:programs(name, code), place:places(name, path, level, district_id, parent_id))',
      )
      .in('id', input.photoIds)
      .eq('organization_id', ctx.orgId);
    if (!data?.length) throw new ActionError('notFound');
    const districtIds = [...new Set(data.map((p) => p.report?.place?.district_id).filter((x): x is string => !!x))];
    const parentIds = [...new Set(data.map((p) => p.report?.place?.parent_id).filter((x): x is string => !!x))];
    const { data: places } = await ctx.supabase.from('places').select('id, name, level').in('id', [...districtIds, ...parentIds]);
    const pl = new Map((places ?? []).map((p) => [p.id, p]));
    const counter = new Map<string, number>();
    const files = data.map((p) => {
      const r = p.report!;
      const place = r.place;
      const district = place?.district_id ? pl.get(place.district_id)?.name : undefined;
      const parent = place?.parent_id ? pl.get(place.parent_id) : undefined;
      const panchayat = parent?.level === 'panchayat' ? parent.name : undefined;
      const folder = [r.program?.name ?? 'Program', district, panchayat, place?.level === 'village' ? place.name : place?.name].filter(Boolean).map((x) => safe(x!)).join('/');
      const base = `${r.report_date}_${safe(r.activity_type)}`;
      const n = (counter.get(folder + base) ?? 0) + 1;
      counter.set(folder + base, n);
      return {
        photoId: p.id,
        fileId: p.file_id,
        path: `${folder}/${base}_${String(n).padStart(2, '0')}.jpg`,
        row: {
          file: `${folder}/${base}_${String(n).padStart(2, '0')}.jpg`,
          program: r.program?.code ?? '',
          place: place?.path ?? '',
          date: r.report_date,
          activity: r.activity_type,
          themes: r.theme_keys.join('; '),
          consent: p.consent,
          children: p.children_present ? 'yes' : 'no',
          caption: p.caption ?? '',
          report: r.what_happened,
        },
      };
    });
    const headers = ['file', 'program', 'place', 'date', 'activity', 'themes', 'consent', 'children', 'caption', 'report'];
    const csv = toCsv(headers, files.map((f) => headers.map((h) => f.row[h as keyof typeof f.row])));
    return { files: files.map(({ photoId, fileId, path }) => ({ photoId, fileId, path })), csv };
  },
);

/** Photos for the Program › Media tab and the Activity page (loaded when the tab opens). */
export const programPhotosAction = action({ permission: 'media.view', module: MODULE, schema: scopeIdSchema, allowReadOnly: true }, async (input, ctx) =>
  photosFor(ctx.orgId, { programId: input.id }),
);
export const activityPhotosAction = action({ module: MODULE, schema: scopeIdSchema, allowReadOnly: true }, async (input, ctx) =>
  photosFor(ctx.orgId, { activityId: input.id }),
);

/** Activities to attach photos to (in scope; newest first). */
export const searchActivitiesAction = action(
  { permission: 'program.view', module: MODULE, schema: activitySearchSchema, allowReadOnly: true },
  async (input, ctx) => {
    let q = ctx.supabase.from('activities').select('id, name, start_date, program:programs(name)').eq('organization_id', ctx.orgId).is('deleted_at', null);
    if (input.q.trim()) q = q.ilike('name', `%${input.q.replace(/[%,()]/g, ' ').trim()}%`);
    if (input.programId) q = q.eq('program_id', input.programId);
    const { data } = await q.order('start_date', { ascending: false }).limit(20);
    return (data ?? []).map((a) => ({ id: a.id, name: a.name, date: a.start_date, program: a.program?.name ?? '' }));
  },
);
