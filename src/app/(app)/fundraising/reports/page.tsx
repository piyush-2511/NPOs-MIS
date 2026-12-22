import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { DonorReportPicker } from '@/features/donor-reports/components/DonorReportPicker';
import { yearStartMonth } from '@/features/donor-reports/queries';
import { donorChoices } from '@/features/donors/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { yearStart } from '@/lib/finance/year';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.report'))('title') };
}

export default async function DonorReportsPage() {
  await requireUser('/fundraising/reports');
  const me = await requirePermission('fundraising.report.view');
  const org = me.organization.id;
  const [month, { form }, priv, t, tc] = await Promise.all([yearStartMonth(org), donorChoices(org, await getLocale()), can('fundraising.donor.private'), getTranslations('fund.report'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <DonorReportPicker types={form.types.map((x) => ({ id: x.id, name: x.name }))} from={yearStart(todayIST(), month)} to={todayIST()} canPrivate={priv} />
    </>
  );
}
