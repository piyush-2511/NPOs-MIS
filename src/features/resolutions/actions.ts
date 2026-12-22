'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { boardMembers } from '@/features/board/queries';
import { action, checkField, must, serialIsMade, type ActionContext } from '@/lib/actions/action';
import { tableFile, type TableCell } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { notify } from '@/lib/notify';
import { colleagues } from '@/lib/org/colleagues';
import { letterhead } from '@/lib/org/letterhead';
import { parseListQuery } from '@/lib/views/filters';
import { allResolutions, RESOLUTION_FILTERS, RESOLUTION_SORTS } from './queries';
import { followSchema, resolutionRowSchema, resolutionSchema, resolutionSearchSchema } from './schema';

const done = () => revalidatePath('/governance', 'layout');
const ROW = 'id, number, resolution_text, follow_up_by, follow_up_due' as const;

/** Tells the person who has to do something, once: when it is given to them. */
async function tell(ctx: ActionContext, row: { number: string; resolution_text: string; follow_up_by: string | null; follow_up_due: string | null }, before: string | null) {
  if (!row.follow_up_by || row.follow_up_by === before) return;
  const who = (await colleagues(ctx.orgId)).find((c) => c.memberId === row.follow_up_by);
  await notify({ orgId: ctx.orgId, to: [who?.userId ?? null], from: ctx.user.id, key: row.follow_up_due ? 'followDue' : 'follow', values: { number: row.number, text: row.resolution_text.slice(0, 200), date: row.follow_up_due ? formatDate(row.follow_up_due) : '' }, link: '/governance/resolutions', namespace: 'gov.notes' });
}
const before = async (ctx: ActionContext, id?: string) => (id ? must(await ctx.supabase.from('resolutions').select('follow_up_by').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle()).follow_up_by : null);

export const saveResolutionAction = action({ permission: 'governance.meeting.edit', schema: resolutionSchema }, async ({ id, ...v }, ctx) => {
  const old = await before(ctx, id);
  const res = id ? await ctx.supabase.from('resolutions').update(v).eq('id', id).eq('organization_id', ctx.orgId).select(ROW).maybeSingle()
    : await ctx.supabase.from('resolutions').insert(serialIsMade({ organization_id: ctx.orgId, ...v })).select(ROW).single();
  checkField(res);
  const row = must(res);
  await tell(ctx, row, old);
  done();
  return row.number;
});

/** What is done after a decision. This stays open when the minutes are signed. */
export const saveFollowUpAction = action({ permission: 'governance.meeting.edit', schema: followSchema }, async ({ id, ...v }, ctx) => {
  const old = await before(ctx, id);
  const res = await ctx.supabase.from('resolutions').update(v).eq('id', id).eq('organization_id', ctx.orgId).select(ROW).maybeSingle();
  checkField(res);
  const row = must(res);
  await tell(ctx, row, old);
  done();
  return row.number;
});

export const deleteResolutionAction = action({ permission: 'governance.meeting.edit', schema: resolutionRowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('resolutions').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

export const exportResolutionsAction = action({ permission: 'governance.view', schema: resolutionSearchSchema }, async ({ query }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const q = parseListQuery(new URLSearchParams(query), { filters: RESOLUTION_FILTERS, sorts: RESOLUTION_SORTS });
  const [rows, board, people, t, head] = await Promise.all([allResolutions(ctx.orgId, q), boardMembers(ctx.orgId), colleagues(ctx.orgId), getTranslations('gov.res'), letterhead(ctx.org)]);
  const who = (id: string | null) => board.find((b) => b.id === id)?.name ?? null;
  const day = (d: string | null) => (d ? new Date(d) : null);
  return tableFile({
    title: t('title'), fileName: 'resolutions', format: 'xlsx', locale, ...head,
    headers: [t('number'), t('text'), t('date'), t('meeting'), t('proposed'), t('seconded'), t('for'), t('against'), t('abstained'), t('result'), t('followBy'), t('followDue'), t('followDone')],
    rows: rows.map((r): TableCell[] => [r.number, r.resolution_text, day(r.decided_on), r.meeting?.title ?? null, who(r.proposed_by), who(r.seconded_by), r.votes_for, r.votes_against, r.abstained, r.passed ? t('passed') : t('failed'), people.find((p) => p.memberId === r.follow_up_by)?.name ?? null, day(r.follow_up_due), day(r.follow_up_done_on)]),
  });
});
