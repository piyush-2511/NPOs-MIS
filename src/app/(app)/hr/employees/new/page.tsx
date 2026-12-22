import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { EmployeeForm } from '@/features/employees/components/EmployeeForm';
import { employeeChoices, employeeNames } from '@/features/employees/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.emp'))('quickAdd') };
}

export default async function NewEmployeePage() {
  await requireUser('/hr/employees/new');
  const me = await requirePermission('hr.employee.edit');
  const [choices, names, t, tc] = await Promise.all([employeeChoices(me.organization.id, await getLocale()), employeeNames(me.organization.id), getTranslations('hr.emp'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/employees' }]} title={t('quickAdd')} intro={t('quickIntro')} />
      <EmployeeForm choices={choices} names={names} today={todayIST()} />
    </>
  );
}
