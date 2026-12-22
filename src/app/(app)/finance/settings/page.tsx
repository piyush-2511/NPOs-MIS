import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SettingsForm } from '@/features/finance-setup/components/SettingsForm';
import { financeSettings } from '@/features/finance-setup/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { colleagues } from '@/lib/org/colleagues';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.setup'))('settingsTitle') };
}

export default async function FinanceSettingsPage() {
  await requireUser('/finance/settings');
  const { organization } = await requirePermission('finance.setup');
  const [value, people, t, tf, tc] = await Promise.all([financeSettings(organization.id), colleagues(organization.id), getTranslations('finance.setup'), getTranslations('finance'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('settingsTitle')} />
      <SettingsForm value={value} people={people.map((p) => ({ id: p.memberId, name: p.name, active: p.active }))} />
    </>
  );
}
