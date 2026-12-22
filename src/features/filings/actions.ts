'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { action, checkField, checkUnique, must } from '@/lib/actions/action';
import { todayIST } from '@/lib/dates';
import { tableFile, type TableCell } from '@/lib/export/table';
import { filingState } from '@/lib/governance/status';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { notify } from '@/lib/notify';
import { colleagues } from '@/lib/org/colleagues';
import { letterhead } from '@/lib/org/letterhead';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';
import { allFilings, FILING_FILTERS, FILING_SORTS } from './queries';
import { filedSchema, filingRowSchema, filingSchema, filingSearchSchema } from './schema';

const done = () => revalidatePath('/governance', 'layout');

export const saveFilingAction = action({ permission: 'governance.compliance.edit', schema: filingSchema }, async ({ id, ...v }, ctx) => {
  const old = id ? must(await ctx.supabase.from('compliance_filings').select('owner_id').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle()) : null;
  const res = id ? await ctx.supabase.from('compliance_filings').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('compliance_filings').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  if (res.error?.code === 'P0001') checkField(res);
  checkUnique(res, 'period', 'filingTwice');
  must(res);
  if (v.status !== 'filed' && old?.owner_id !== v.owner_id) {
    const [people, { filing_type }] = await Promise.all([colleagues(ctx.orgId), listValues(ctx.orgId, ['filing_type'], 'en')]);
    await notify({ orgId: ctx.orgId, to: [people.find((p) => p.memberId === v.owner_id)?.userId ?? null], from: ctx.user.id, key: 'filing', values: { name: filing_type.find((x) => x.id === v.type_id)?.label ?? '', period: v.period, date: formatDate(v.due_on) }, link: '/governance/filings', namespace: 'gov.notes' });
  }
  done();
  return true;
});

export const markFiledAction = action({ permission: 'governance.compliance.edit', schema: filedSchema }, async ({ id, file_id, ...v }, ctx) => {
  // A paper that is already there stays when no new one is chosen.
  const res = await ctx.supabase.from('compliance_filings').update({ ...v, status: 'filed', ...(file_id ? { file_id } : {}) }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  checkField(res);
  must(res);
  done();
  return true;
});
export const deleteFilingAction = action({ permission: 'governance.compliance.edit', schema: filingRowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('compliance_filings').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

/** The list as it is searched now, to give to the CA. */
export const exportFilingsAction = action({ permission: 'governance.view', schema: filingSearchSchema }, async ({ query }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const today = todayIST();
  const q = parseListQuery(new URLSearchParams(query), { filters: FILING_FILTERS, sorts: FILING_SORTS });
  const [rows, { filing_type }, people, t, head] = await Promise.all([allFilings(ctx.orgId, q, today), listValues(ctx.orgId, ['filing_type'], locale), colleagues(ctx.orgId), getTranslations('gov.fil'), letterhead(ctx.org)]);
  return tableFile({
    title: t('title'), fileName: 'compliance-filings', format: 'xlsx', locale, ...head, headers: [t('type'), t('period'), t('due'), t('owner'), t('status'), t('filedOn'), t('ack'), t('remarks')],
    rows: rows.map((f): TableCell[] => [filing_type.find((x) => x.id === f.type_id)?.label ?? '', f.period, new Date(f.due_on), people.find((p) => p.memberId === f.owner_id)?.name ?? '', t(`states.${filingState(today, f.status, f.due_on)}`), f.filed_on ? new Date(f.filed_on) : null, f.acknowledgement, f.remarks]),
  });
});
