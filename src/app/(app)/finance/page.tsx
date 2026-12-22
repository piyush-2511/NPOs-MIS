import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { HBars } from '@/components/patterns/HBars';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { PairChart } from '@/components/patterns/PairChart';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { BudgetBars } from '@/features/budgets/components/BudgetBars';
import { financeDashboard } from '@/features/finance-dashboard/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { niceMax } from '@/lib/finance/axis';
import { rupees } from '@/lib/finance/money';
import { yearLabel } from '@/lib/finance/year';
import type { Locale } from '@/lib/i18n/config';
import { formatCompactINR, formatMonth, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.dashboard'))('title') };
}

export default async function FinancePage() {
  await requireUser('/finance');
  const { organization } = await requirePermission('finance.view');
  const locale = (await getLocale()) as Locale;
  const [d, canAdd, canReview, canTally, t, te, tf, tc] = await Promise.all([
    financeDashboard(organization.id), can('finance.entry.add'), can('finance.review'), can('finance.tally'), getTranslations('finance.dashboard'), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin'),
  ]);
  const inr = (n: number) => rupees(n, locale);
  const max = niceMax(Math.max(...d.months.flatMap((m) => [m.income, m.expense])));
  const top = d.top[0]?.expense ?? 1;
  const reports = `/finance/reports?from=${d.year_start}`;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')}>
        {canAdd && <Button asChild><Link href="/finance/entries/new?kind=expense" className="no-underline">{te('record.expense')}</Link></Button>}
        {canAdd && <Button asChild variant="quiet"><Link href="/finance/entries/new?kind=income" className="no-underline">{te('record.income')}</Link></Button>}
      </PageHead>
      {d.waiting > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 sm:py-3">
          <p>{t('waiting', { n: Number(d.waiting) })}</p>
          {canReview && <Button asChild><Link href="/finance/review" className="no-underline">{t('reviewNow')}</Link></Button>}
        </Card>
      )}
      <KpiCards
        items={[
          { label: t('monthIncome'), value: inr(d.month_income) }, { label: t('monthExpense'), value: inr(d.month_expense) },
          { label: t('yearIncome'), value: inr(d.year_income), note: yearLabel(d.year_start), href: reports }, { label: t('yearExpense'), value: inr(d.year_expense), note: yearLabel(d.year_start), href: reports },
          { label: t('balance'), value: inr(d.balance) }, { label: t('toPay'), value: inr(d.claims_to_pay), href: '/finance/claims?f_status=payment' },
          { label: t('toApprove'), value: formatNumber(d.claims_to_approve, locale), href: '/finance/claims' }, { label: t('notExported'), value: formatNumber(d.not_exported, locale), href: canTally ? '/finance/tally' : undefined },
        ]}
      />
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardBar>{t('byMonth')}</CardBar>
          <PairChart
            title={t('byMonth')} names={[t('income'), t('spending')]} tableLabel={t('asTable')} max={max} axis={[0, 1, 2, 3, 4].map((i) => formatCompactINR((max * i) / 4, locale))}
            points={d.months.map((m) => ({ label: formatMonth(m.month, locale, true), full: formatMonth(m.month, locale), a: m.income, b: m.expense }))} texts={d.months.map((m) => [inr(m.income), inr(m.expense)])}
          />
        </Card>
        <Card>
          <CardBar>{t('top')}</CardBar>
          {d.top.length ? <HBars items={d.top.map((c) => ({ id: c.label ?? '', label: c.label ?? '', value: inr(c.expense), percent: (c.expense / top) * 100 }))} /> : <p className="text-sm text-muted-foreground">{t('nothingYet')}</p>}
        </Card>
      </div>
      <Card>
        <CardBar>{t('budgets')} <Button asChild size="sm" variant="quiet"><Link href="/finance/budgets" className="text-white no-underline">{t('allBudgets')}</Link></Button></CardBar>
        {d.budgets.length ? <BudgetBars items={d.budgets} linked /> : <p className="text-sm text-muted-foreground">{t('noBudgets')}</p>}
      </Card>
    </>
  );
}
