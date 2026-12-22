import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { yearStartMonth } from '@/features/donor-reports/queries';
import { periodRange } from '@/features/program-dashboards/period';
import { dashboardChoices } from '@/features/program-dashboards/queries';
import { ReportPicker } from '@/features/program-reports/components/ReportPicker';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.report'))('title') };
}

export default async function ProgramReportsPage() {
  await requireUser('/program/reports');
  const me = await requirePermission('program.report.view');
  const { from, to } = periodRange('year', todayIST(), undefined, undefined, await yearStartMonth(me.organization.id));
  const [choices, t, tc] = await Promise.all([dashboardChoices(me.organization.id), getTranslations('work.report'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <ReportPicker branches={choices.branches} from={from} to={to < todayIST() ? to : todayIST()} />
    </>
  );
}
