'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { action } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { pdfFile, printedAmount, tableFile } from '@/lib/export/table';
import { amountInWords, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatDateNumeric, formatMonth } from '@/lib/i18n/format';
import { letterhead } from '@/lib/org/letterhead';
import { colleagues } from '@/lib/org/colleagues';
import { groupReport, monthReport, paidBills } from './queries';
import { reportFileSchema, statementSchema } from './schema';

const permission = 'finance.view';

export const reportFileAction = action({ permission, schema: reportFileSchema }, async (v, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [t, head] = await Promise.all([getTranslations('finance.reports'), letterhead(ctx.org)]);
  const period = t('fromTo', { from: formatDate(v.from, locale), to: formatDate(v.to, locale) });
  const common = { format: v.format, locale, ...head };
  if (v.what === 'months') {
    const rows = await monthReport(ctx.orgId, v, v.pending);
    const sum = (k: 'income' | 'expense') => sumMoney(rows.map((r) => r[k]));
    return tableFile({
      ...common, title: `${t('months')}, ${period}`, fileName: 'finance-months', amounts: [1, 2, 3], headers: [t('month'), t('income'), t('expense'), t('net')],
      rows: [...rows.map((r) => [formatMonth(r.month, locale), r.income, r.expense, sumMoney([r.income, -r.expense])]), [t('total'), sum('income'), sum('expense'), sumMoney([sum('income'), -sum('expense')])]],
    });
  }
  const rows = await groupReport(ctx.orgId, v.group, v, v.pending);
  const sum = (k: 'income' | 'expense') => sumMoney(rows.map((r) => r[k]));
  return tableFile({
    ...common, title: `${t(`by.${v.group}`)}, ${period}`, fileName: `finance-by-${v.group}`, amounts: [1, 2], headers: [t(`groups.${v.group}`), t('income'), t('expense'), t('entries')],
    rows: [...rows.map((r) => [r.label ?? t('noProgram'), r.income, r.expense, Number(r.entries)]), [t('total'), sum('income'), sum('expense'), rows.reduce((n, r) => n + Number(r.entries), 0)]],
  });
});

/** What one person got back for their claims between two dates, as a letter they can keep. */
export const payoutStatementAction = action({ permission, schema: statementSchema }, async (v, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [bills, people, t, head] = await Promise.all([paidBills(ctx.orgId, v.person, v), colleagues(ctx.orgId), getTranslations('finance.reports'), letterhead(ctx.org)]);
  if (!bills.length) throw new ActionError('notFound');
  const name = people.find((p) => p.memberId === v.person)?.name ?? '—';
  const total = sumMoney(bills.map((b) => b.amount));
  return pdfFile('payout-statement', {
    title: t('statementTitle'), locale, ...head,
    details: [[t('person'), name], [t('period'), t('fromTo', { from: formatDate(v.from, locale), to: formatDate(v.to, locale) })]],
    tables: [{
      headers: [t('paidOn'), t('claim'), t('billDate'), t('category'), t('paidTo'), t('account'), t('reference'), t('amount')], widths: [1, 0.9, 1, 1.4, 1.4, 1.2, 1.1, 1], numbers: [7],
      rows: bills.map((b) => [formatDateNumeric(b.paid_on!), b.claim.number, formatDateNumeric(b.bill_date), b.category?.label ?? '', b.paid_to, b.source?.label ?? '', b.reference ?? '', printedAmount(b.amount)]),
      total: [t('total'), '', '', '', '', '', '', printedAmount(total)],
    }],
    notes: [amountInWords(total)], signatures: [t('person'), t('paidBy')],
  });
});
