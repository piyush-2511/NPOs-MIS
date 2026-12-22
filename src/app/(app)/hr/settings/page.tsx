import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { WorkingDaysForm } from '@/features/leave/components/SetupViews';
import { hrSettings } from '@/features/leave/queries';
import { RateList } from '@/features/payroll/components/PayrollViews';
import { payrollRates, salaryCategories } from '@/features/payroll/queries';
import { requireUser } from '@/lib/auth/user';
import { orgModules, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.setup'))('title') };
}

export default async function HrSettingsPage() {
  await requireUser('/hr/settings');
  const me = await requirePermission('hr.setup');
  const org = me.organization.id;
  const [settings, categories, rates, modules, t, tc] = await Promise.all([hrSettings(org), salaryCategories(org), payrollRates(org), orgModules(org), getTranslations('hr.setup'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <WorkingDaysForm settings={settings} categories={modules.includes('finance') ? categories : null} />
      <RateList rows={rates} canEdit />
    </>
  );
}
