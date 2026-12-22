import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RunView } from '@/features/payroll/components/PayrollViews';
import { getRun, payrollAccounts, payrollGaps } from '@/features/payroll/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { isMonth } from '@/lib/hr/calendar';
import { formatMonth } from '@/lib/i18n/format';
import { nameOfUser } from '@/lib/org/colleagues';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.roll'))('title') };
}

export default async function PayrollMonthPage({ params }: { params: Promise<{ month: string }> }) {
  const { month } = await params;
  const user = await requireUser(`/hr/payroll/${month}`);
  const me = await requirePermission('hr.payroll', 'hr.payroll.approve', 'hr.payroll.pay');
  const data = isMonth(month) ? await getRun(me.organization.id, month) : null;
  if (!data) notFound();
  const [prepare, approve, pay, priv, nameOf, locale, t, tc] = await Promise.all([can('hr.payroll'), can('hr.payroll.approve'), can('hr.payroll.pay'), can('hr.employee.private'), nameOfUser(me.organization.id), getLocale(), getTranslations('hr.roll'), getTranslations('admin')]);
  const [gaps, accounts] = await Promise.all([prepare ? payrollGaps(me.organization.id, month) : [], pay ? payrollAccounts(me.organization.id) : []]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/payroll' }]} title={t('of', { month: formatMonth(month, locale === 'hi' ? 'hi' : 'en') })} />
      <RunView data={data} gaps={gaps} accounts={accounts} can={{ prepare, approve, pay, bank: pay && priv, full: me.role.fullAccess }} me={user.id} today={todayIST()}
        names={{ prepared: nameOf(data.run.prepared_by), approved: nameOf(data.run.approved_by), paid: nameOf(data.run.paid_by) }} />
    </>
  );
}
