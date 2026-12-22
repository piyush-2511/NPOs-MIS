import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CheckField, SelectField } from '@/components/patterns/Form';
import { PageHead } from '@/components/patterns/PageHead';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { Card, CardBar } from '@/components/ui/card';
import { GroupTable, MonthTable, PayoutTable, ReportFiles } from '@/features/finance-reports/components/ReportTables';
import { groupReport, monthReport, payoutReport } from '@/features/finance-reports/queries';
import { GROUPS } from '@/features/finance-reports/schema';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { readPeriod, thisYear } from '@/lib/org/year';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.reports'))('title') };
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/reports');
  const { organization } = await requirePermission('finance.view');
  const sp = await searchParams;
  const period = readPeriod(sp, await thisYear(organization.id));
  const group = GROUPS.find((g) => g === sp.group) ?? 'category';
  const pending = sp.pending === 'on';
  const [groups, months, payouts, t, tf, tc] = await Promise.all([
    groupReport(organization.id, group, period, pending), monthReport(organization.id, period, pending), payoutReport(organization.id, period), getTranslations('finance.reports'), getTranslations('finance'), getTranslations('admin'),
  ]);
  const options = { ...period, group, pending };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')} intro={pending ? t('introPending') : t('intro')} />
      <PeriodForm {...period} button={t('show')}>
        <SelectField name="group" label={t('groupBy')} options={GROUPS.map((g) => ({ value: g, label: t(`groups.${g}`) }))} defaultValue={group} />
        <CheckField name="pending" label={t('pending')} defaultChecked={pending} />
      </PeriodForm>
      <Card>
        <CardBar>{t(`by.${group}`)}</CardBar>
        <div className="mb-3 flex justify-end"><ReportFiles what="groups" options={options} /></div>
        <GroupTable rows={groups} group={group} />
      </Card>
      <Card>
        <CardBar>{t('months')}</CardBar>
        <div className="mb-3 flex justify-end"><ReportFiles what="months" options={options} /></div>
        <MonthTable rows={months} />
      </Card>
      <Card>
        <CardBar>{t('payouts')}</CardBar>
        <PayoutTable rows={payouts} {...period} />
      </Card>
    </>
  );
}
