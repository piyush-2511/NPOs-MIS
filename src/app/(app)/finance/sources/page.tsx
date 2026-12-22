import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SourcesList } from '@/features/finance-setup/components/SourcesList';
import { paymentSources } from '@/features/finance-setup/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.setup'))('sources') };
}

export default async function SourcesPage() {
  await requireUser('/finance/sources');
  const { organization } = await requirePermission('finance.setup');
  const [rows, t, tf, tc] = await Promise.all([paymentSources(organization.id), getTranslations('finance.setup'), getTranslations('finance'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('sources')} intro={t('sourcesIntro')} />
      <SourcesList rows={rows} />
    </>
  );
}
