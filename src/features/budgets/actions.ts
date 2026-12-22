'use server';

import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { getProgram } from '@/features/program-list/queries';
import { action, checkUnique, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { excelFile, pdfFile, printedAmount } from '@/lib/export/table';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatDateNumeric } from '@/lib/i18n/format';
import { letterhead } from '@/lib/org/letterhead';
import { programExpenses, programHeads, programMoney } from './queries';
import { fileSchema, headSchema, removeHeadSchema } from './schema';

const permission = 'finance.budget';

export const saveHeadAction = action({ permission, schema: headSchema }, async ({ id, program_id, category_id, amount }, ctx) => {
  const res = id
    ? await ctx.supabase.from('program_budget_heads').update({ amount }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('program_budget_heads').insert({ organization_id: ctx.orgId, program_id, category_id, amount }).select('id').single();
  checkUnique(res, 'category_id', 'headTaken');
  must(res);
  revalidatePath('/finance', 'layout');
  return null;
});

export const removeHeadAction = action({ permission, schema: removeHeadSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('program_budget_heads').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/finance', 'layout');
  return null;
});

/** The utilisation report for the funder, as an Excel workbook or a PDF to print and sign. */
export const utilisationFileAction = action({ permission: 'finance.view', schema: fileSchema }, async ({ program: id, format }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [p, money, heads, expenses, t, head] = await Promise.all([
    getProgram(ctx.org, id), programMoney(ctx.orgId), programHeads(id), programExpenses(ctx.orgId, id), getTranslations('finance.budgets'), letterhead(ctx.org),
  ]);
  if (!p) throw new ActionError('notFound');
  const m = money.get(id) ?? { received: 0, spent: 0, unpaid: 0 };
  const period = p.ends_on ? t('fromTo', { from: formatDate(p.starts_on, locale), to: formatDate(p.ends_on, locale) }) : t('fromOn', { from: formatDate(p.starts_on, locale) });
  const state = (h: (typeof heads)[number]) => t(`states.${h.spent <= h.budget ? 'within' : h.head_id ? 'over' : 'none'}`);
  const name = `utilisation-${p.name.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 40)}`;
  const headCols = [t('head'), t('budget'), t('spent'), t('remaining'), t('status')];
  const costCols = [t('date'), t('category'), t('paidTo'), t('narration'), t('amount')];
  if (format === 'xlsx') {
    return excelFile(name, [
      { name: t('summary'), headers: [p.name, ''], rows: [[t('funder'), p.funder], [t('period'), period], [t('sanctioned'), p.sanctioned_amount], [t('received'), m.received], [t('spent'), m.spent], [t('left'), m.received - m.spent]] },
      { name: t('byHead'), headers: headCols, rows: heads.map((h) => [h.category, h.budget, h.spent, h.budget - h.spent, state(h)]) },
      { name: t('expenses'), headers: costCols, rows: expenses.map((e) => [new Date(e.entry_date), e.category?.label ?? null, e.party, e.narration, e.amount]) },
    ]);
  }
  return pdfFile(name, {
    title: t('utilisationOf', { name: p.name }), locale, ...head,
    details: [
      [t('funder'), p.funder], [t('period'), period], [t('sanctioned'), rupees(p.sanctioned_amount, locale)], [t('received'), rupees(m.received, locale)],
      [t('spent'), rupees(m.spent, locale)], [t('left'), rupees(m.received - m.spent, locale)],
    ],
    tables: [
      { title: t('byHead'), headers: headCols, numbers: [1, 2, 3], widths: [2, 1, 1, 1, 1.2], rows: heads.map((h) => [h.category, printedAmount(h.budget), printedAmount(h.spent), printedAmount(h.budget - h.spent), state(h)]) },
      {
        title: t('expenses'), headers: costCols, numbers: [4], widths: [0.9, 1.4, 1.5, 3, 1],
        rows: expenses.map((e) => [formatDateNumeric(e.entry_date), e.category?.label ?? '', e.party, e.narration, printedAmount(e.amount)]), total: [t('total'), '', '', '', printedAmount(m.spent)],
      },
    ],
    signatures: [t('preparedBy'), t('authorised')],
  });
});
