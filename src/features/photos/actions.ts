'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { deleteFiles } from '@/features/media-storage/purge';
import { placePaths } from '@/features/place-list/queries';
import { programNames } from '@/features/program-list/queries';
import { action, check, checkField, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { fileUrls } from '@/lib/files/signed';
import { photoPaths } from '@/lib/media/zip';
import { notify, usersWho } from '@/lib/notify';
import { listValues } from '@/lib/org/lists';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { usablePhotos } from './queries';
import { downloadSchema, hashesSchema, homeSchema, personSchema, photoEditSchema, photoSchema, pickSchema, reportEditSchema, reportSchema, reviewSchema, trashSchema } from './schema';

const done = () => revalidatePath('/', 'layout');

/** First step of an upload. Answers with the same report when the phone sends it again after a lost connection. */
export const createReportAction = action({ permission: 'marketing.photo.upload', schema: reportSchema }, async ({ themes, ...v }, ctx) => {
  const find = () => ctx.supabase.from('field_reports').select('id').eq('organization_id', ctx.orgId).eq('client_key', v.client_key).maybeSingle();
  let report = (await find()).data?.id;
  if (!report) {
    const res = await ctx.supabase.from('field_reports').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
    if (res.error?.code === '23505') report = must(await find()).id;
    else {
      checkField(res);
      report = must(res).id;
    }
  }
  if (themes.length) checkField(await ctx.supabase.from('field_report_themes').upsert(themes.map((theme_id) => ({ organization_id: ctx.orgId, report_id: report!, theme_id })), { onConflict: 'report_id,theme_id', ignoreDuplicates: true }));
  return { id: report };
});

export const addPhotoAction = action({ permission: 'marketing.photo.upload', schema: photoSchema }, async (v, ctx) => {
  const res = await ctx.supabase.from('photos').insert({ organization_id: ctx.orgId, ...v });
  if (res.error?.code === '23505') {
    const mine = await ctx.supabase.from('photos').select('id').eq('organization_id', ctx.orgId).eq('client_key', v.client_key).maybeSingle();
    if (!mine.data) throw new ActionError('photoKnown');
    return true;
  }
  checkField(res);
  return true;
});

/** After the last photo of a report: tells the people who review. */
export const uploadDoneAction = action({ permission: 'marketing.photo.upload', schema: photoEditSchema.pick({ id: true }) }, async ({ id }, ctx) => {
  const { data } = await ctx.supabase.from('field_reports').select('place_name, place_id, photos(count)').eq('id', id).eq('created_by', ctx.user.id).maybeSingle();
  const n = data?.photos[0]?.count ?? 0;
  if (data && n) {
    const place = data.place_name ?? (data.place_id ? (await placePaths(ctx.orgId, [data.place_id]))[data.place_id] : '') ?? '';
    await notify({ orgId: ctx.orgId, from: ctx.user.id, namespace: 'mkt.notes', key: 'toReview', to: await usersWho(ctx.orgId, 'marketing.photo.review'), link: '/marketing/review', values: { n: String(n), place } });
  }
  done();
  return true;
});

export const knownPhotosAction = action({ permission: 'marketing.photo.upload', schema: hashesSchema }, async ({ hashes }, ctx) => must(await ctx.supabase.rpc('known_photos', { p_org: ctx.orgId, p_hashes: hashes })));

/** Says how many planned posts and stories lose the photo when it can no longer be used. */
export const savePhotoAction = action({ schema: photoEditSchema }, async ({ id, ...v }, ctx) => {
  const [before, posts, stories] = await Promise.all([
    ctx.supabase.from('photos').select('usable').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle(),
    ctx.supabase.from('content_post_photos').select('post_id', { count: 'exact', head: true }).eq('photo_id', id), ctx.supabase.from('story_photos').select('story_id', { count: 'exact', head: true }).eq('photo_id', id),
  ]);
  const res = await ctx.supabase.from('photos').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('usable').maybeSingle();
  checkField(res);
  const now = must(res);
  let left = 0;
  if (before.data?.usable && !now.usable) {
    const [p, s] = await Promise.all([ctx.supabase.from('content_post_photos').select('post_id', { count: 'exact', head: true }).eq('photo_id', id), ctx.supabase.from('story_photos').select('story_id', { count: 'exact', head: true }).eq('photo_id', id)]);
    left = (posts.count ?? 0) + (stories.count ?? 0) - (p.count ?? 0) - (s.count ?? 0);
  }
  done();
  return { left };
});

export const saveReportAction = action({ schema: reportEditSchema }, async ({ id, themes, ...v }, ctx) => {
  const res = await ctx.supabase.from('field_reports').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  checkField(res);
  must(res);
  const old = must(await ctx.supabase.from('field_report_themes').select('theme_id').eq('report_id', id)).map((t) => t.theme_id);
  const remove = old.filter((t) => !themes.includes(t));
  const add = themes.filter((t) => !old.includes(t));
  if (remove.length) check(await ctx.supabase.from('field_report_themes').delete().eq('report_id', id).in('theme_id', remove));
  if (add.length) checkField(await ctx.supabase.from('field_report_themes').insert(add.map((theme_id) => ({ organization_id: ctx.orgId, report_id: id, theme_id }))));
  done();
  return true;
});

export const reviewPhotosAction = action({ permission: 'marketing.photo.review', schema: reviewSchema }, async (v, ctx) => {
  const approve = v.decision === 'approve';
  const n = must(await ctx.supabase.rpc('review_photos', { p_org: ctx.orgId, p_ids: v.ids, p_approve: approve, p_reason: approve ? undefined : v.reason }));
  if (!approve) {
    const rows = must(await ctx.supabase.from('photos').select('created_by, file_id, thumb_file_id').in('id', v.ids));
    for (const by of new Set(rows.map((r) => r.created_by))) {
      await notify({ orgId: ctx.orgId, from: ctx.user.id, namespace: 'mkt.notes', key: 'rejected', to: [by], link: '/marketing/upload', values: { n: String(rows.filter((r) => r.created_by === by).length), reason: v.reason } });
    }
    // The decision stands even when a file cannot be deleted now: the nightly job tries again.
    try {
      const files = await supabaseAdmin().from('files').select('id, storage_key').in('id', rows.flatMap((r) => [r.file_id, r.thumb_file_id]).filter((x): x is string => !!x));
      if (files.error) throw files.error;
      await deleteFiles(files.data.map((f) => ({ file_id: f.id, storage_key: f.storage_key })));
    } catch (e) {
      console.error('[photos] rejected files', e);
    }
  }
  done();
  return n;
});

export const trashPhotosAction = action({ permission: 'marketing.photo.edit', schema: trashSchema }, async ({ ids, trash }, ctx) => {
  const n = must(await ctx.supabase.rpc('trash_photos', { p_org: ctx.orgId, p_ids: ids, p_trash: trash }));
  if (!n) throw new ActionError('photosChanged');
  done();
  return n;
});

export const photoOnHomeAction = action({ permission: 'marketing.home', schema: homeSchema }, async ({ id, title }, ctx) => {
  check(await ctx.supabase.rpc('photo_on_home', { p_photo: id, p_title: title }));
  done();
  return true;
});

export const addPersonAction = action({ permission: 'marketing.photo.edit', schema: personSchema }, async ({ photo_id, who }, ctx) => {
  const res = await ctx.supabase.from('photo_people').insert({ organization_id: ctx.orgId, photo_id, beneficiary_id: who });
  if (res.error && res.error.code !== '23505') throw res.error;
  done();
  return true;
});
export const removePersonAction = action({ permission: 'marketing.photo.edit', schema: personSchema }, async ({ photo_id, who }, ctx) => {
  check(await ctx.supabase.from('photo_people').delete().eq('photo_id', photo_id).eq('beneficiary_id', who).eq('organization_id', ctx.orgId));
  done();
  return true;
});

/** The list for "Download as folders". The browser fetches the pictures itself and packs them. */
export const downloadListAction = action({ permission: 'marketing.photo.download', schema: downloadSchema }, async ({ ids }, ctx) => {
  const locale = await getLocale();
  const rows = must(await ctx.supabase.from('photos').select('id, file_id, consent, children, usable, rating, note, report:field_reports!inner(program_id, place_id, place_name, activity_type_id, event_on, taken_by, what_happened)')
    .eq('organization_id', ctx.orgId).eq('status', 'approved').in('id', ids).order('id'));
  const [programs, lists, places, urls] = await Promise.all([programNames(ctx.orgId), listValues(ctx.orgId, ['photo_activity'], locale), placePaths(ctx.orgId, rows.map((r) => r.report.place_id)), fileUrls(rows.map((r) => r.file_id), 1800)]);
  const facts = rows.map((r) => ({
    program: programs.find((p) => p.id === r.report.program_id)?.name ?? '', place: r.report.place_name ?? (r.report.place_id ? (places[r.report.place_id] ?? '') : ''), activity: lists.photo_activity.find((a) => a.id === r.report.activity_type_id)?.label ?? '', date: r.report.event_on,
  }));
  const paths = photoPaths(facts);
  const cell = (v: unknown) => { const s = String(v ?? ''); const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
  const csv = ['file,program,place,activity,date,taken_by,consent,children,may_be_used,rating,what_happened,note', ...rows.map((r, i) =>
    [paths[i], facts[i]!.program, facts[i]!.place, facts[i]!.activity, r.report.event_on, r.report.taken_by, r.consent, r.children ? 'yes' : 'no', r.usable ? 'yes' : 'no', r.rating, r.report.what_happened, r.note].map(cell).join(','))].join('\r\n');
  return { files: rows.flatMap((r, i) => (r.file_id && urls[r.file_id] ? [{ path: paths[i]!, url: urls[r.file_id]! }] : [])), csv: `\ufeff${csv}` };
});

/** For the photo picker: only photos that may be used. */
export const pickPhotosAction = action({ permission: 'marketing.content.edit', schema: pickSchema }, async ({ q, program_id, page }, ctx) => usablePhotos(ctx.orgId, q, program_id, page));
