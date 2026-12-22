import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { FundSettingsForm } from '@/features/donations/components/FundSettingsForm';
import { fundSettings } from '@/features/donations/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.settings'))('title') };
}

export default async function FundraisingSettingsPage() {
  await requireUser('/fundraising/settings');
  const me = await requirePermission('fundraising.setup');
  const [data, t, tc] = await Promise.all([fundSettings(me.organization.id), getTranslations('fund.settings'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <FundSettingsForm {...data} />
    </>
  );
}
