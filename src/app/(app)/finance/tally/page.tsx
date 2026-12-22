import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { Card, CardBar } from '@/components/ui/card';
import { ExportHistory } from '@/features/tally/components/ExportHistory';
import { TallyPreview } from '@/features/tally/components/TallyPreview';
import { tallyExports, tallyPreview } from '@/features/tally/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { readPeriod, thisYear } from '@/lib/org/year';

const SHOWN = 200;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.tally'))('title') };
}

export default async function TallyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/tally');
  const me = await requirePermission('finance.tally');
  const period = readPeriod(await searchParams, await thisYear(me.organization.id));
  const locale = (await getLocale()) as Locale;
  const [p, history, canReview, t, tf, tc] = await Promise.all([
    tallyPreview(me.organization.id, period), tallyExports(me), can('finance.review'), getTranslations('finance.tally'), getTranslations('finance'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')} intro={t('intro', { company: p.company })} />
      <PeriodForm {...period} button={t('preview')} />
      <KpiCards
        items={[
          { label: t('ready'), value: formatNumber(p.rows.length, locale) }, { label: t('income'), value: rupees(p.income, locale) }, { label: t('expenses'), value: rupees(p.expense, locale) },
          { label: t('waiting'), value: formatNumber(p.waiting, locale), href: canReview && p.waiting ? '/finance/review' : undefined },
        ]}
      />
      {(p.waiting > 0 || p.noBill > 0) && (
        <div className="flex flex-col gap-1 rounded-md bg-warn-bg px-4 py-3 text-sm text-warn-fg">
          {p.waiting > 0 && <p>{t('warnWaiting', { n: p.waiting })}</p>}
          {p.noBill > 0 && <p>{t('warnNoBill', { n: p.noBill })}</p>}
        </div>
      )}
      {p.clashes.length > 0 && (
        <p role="alert" className="rounded-md bg-bad-bg px-4 py-3 text-sm text-bad-fg">{t('clash', { ledgers: p.clashes.join(', ') })} <Link href="/finance/categories" className="text-bad-fg underline">{t('toCategories')}</Link></p>
      )}
      <TallyPreview rows={p.rows.slice(0, SHOWN)} count={p.rows.length} total={sumMoney([p.income, p.expense])} {...period} blocked={p.clashes.length > 0} />
      <Card>
        <CardBar>{t('history')}</CardBar>
        <ExportHistory rows={history} />
      </Card>
    </>
  );
}
