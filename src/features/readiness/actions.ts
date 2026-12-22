'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { action, checkUnique, must } from '@/lib/actions/action';
import { pdfFile } from '@/lib/export/table';
import { readyPercent } from '@/lib/governance/status';
import type { Locale } from '@/lib/i18n/config';
import { localName } from '@/lib/i18n/label';
import { letterhead } from '@/lib/org/letterhead';
import { readiness } from './queries';
import { answerSchema, itemSchema, nothingSchema, SECTIONS } from './schema';

const done = () => revalidatePath('/governance', 'layout');

export const saveAnswerAction = action({ permission: 'governance.compliance.edit', schema: answerSchema }, async ({ id, answer }, ctx) => {
  must(await ctx.supabase.from('readiness_items').update({ answer }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});
export const saveItemAction = action({ permission: 'governance.compliance.edit', schema: itemSchema }, async ({ id, active, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('readiness_items').update({ ...v, active }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('readiness_items').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkUnique(res, 'label');
  must(res);
  done();
  return true;
});

export const readinessPdfAction = action({ permission: 'governance.view', schema: nothingSchema }, async (_, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [all, t, head] = await Promise.all([readiness(ctx.orgId), getTranslations('gov.ready'), letterhead(ctx.org)]);
  const items = all.filter((i) => i.active);
  const must_ = items.filter((i) => i.must_have && i.result !== 'not_needed');
  return pdfFile('ngo-readiness', {
    title: t('title'), locale, ...head, details: [[t('overall'), `${readyPercent(items.map((i) => i.result))}%`], [t('must'), t('mustOf', { n: must_.filter((i) => i.result === 'yes').length, all: must_.length })]],
    tables: SECTIONS.map((s) => ({ s, rows: items.filter((i) => i.section === s) })).filter((x) => x.rows.length)
      .map(({ s, rows }) => ({ title: `${t(`sections.${s}`)}: ${readyPercent(rows.map((i) => i.result))}%`, headers: [t('paper'), t('needed'), t('have'), t('note')], widths: [4, 1.3, 1.3, 3], rows: rows.map((i) => [localName(locale, i.label, i.label_hi), i.must_have ? t('mustHave') : t('good'), t(`answers.${i.result}`), i.note ?? '']) })),
  });
});
