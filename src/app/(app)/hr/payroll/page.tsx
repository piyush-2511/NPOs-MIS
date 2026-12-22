import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RunList } from '@/features/payroll/components/PayrollViews';
import { listRuns } from '@/features/payroll/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.roll'))('title') };
}

export default async function PayrollPage() {
  await requireUser('/hr/payroll');
  const me = await requirePermission('hr.payroll', 'hr.payroll.approve', 'hr.payroll.pay');
  const [runs, prepare, t, tc] = await Promise.all([listRuns(me.organization.id), can('hr.payroll'), getTranslations('hr.roll'), getTranslations('admin')]);
  const today = todayIST();
  const last = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  const month = runs.some((r) => r.month.startsWith(last) && r.status === 'paid') ? today.slice(0, 7) : last;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <RunList runs={runs} canPrepare={prepare} month={month} />
    </>
  );
}
