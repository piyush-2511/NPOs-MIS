'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { action, check, must } from '@/lib/actions/action';
import { tableFile } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { nameOfUser } from '@/lib/org/colleagues';
import { allEntries, readEntryQuery } from './queries';
import { entrySchema, reviewSchema } from './schema';

export const saveEntryAction = action({ permission: 'finance.entry.add', schema: entrySchema }, async ({ id, kind, ...values }, ctx) => {
  const saved = must(id
    ? await ctx.supabase.from('finance_entries').update(values).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('finance_entries').insert({ organization_id: ctx.orgId, kind, ...values }).select('id').single());
  revalidatePath('/finance', 'layout');
  return saved.id;
});

export const reviewEntriesAction = action({ permission: 'finance.review', schema: reviewSchema }, async ({ ids, approve, total, note }, ctx) => {
  const res = await ctx.supabase.rpc('review_entries', { p_org: ctx.orgId, p_ids: ids, p_approve: approve, p_total: total, p_note: note });
  check(res);
  revalidatePath('/finance', 'layout');
  return res.data ?? 0;
});

/** Downloads every entry that matches what was searched, not only the page on screen. */
export const exportEntriesAction = action({ permission: 'finance.view', schema: z.object({ search: z.string().max(2000) }) }, async ({ search }, ctx) => {
  const [rows, who, t, locale] = await Promise.all([
    allEntries(ctx.orgId, readEntryQuery(new URLSearchParams(search))), nameOfUser(ctx.orgId), getTranslations('finance.entries'), getLocale(),
  ]);
  return tableFile({
    title: t('title'), fileName: 'income-and-expenses', format: 'xlsx', locale: locale as Locale, orgName: ctx.org.organization.name,
    headers: ['date', 'type', 'category', 'party', 'program', 'account', 'income', 'expense', 'narration', 'status', 'voucherNo', 'recordedBy'].map((k) => t(k)),
    rows: rows.map((e) => [
      new Date(e.entry_date), t(`kinds.${e.kind}`), e.category?.label ?? null, e.party, e.program?.name ?? null, e.source?.label ?? null,
      e.kind === 'income' ? e.amount : null, e.kind === 'expense' ? e.amount : null, e.narration, t(`statuses.${e.status}`), e.voucher_no, who(e.created_by),
    ]),
  });
});
