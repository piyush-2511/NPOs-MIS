import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { GovernanceSettingsForm } from '@/features/board/components/BoardViews';
import { feeCategories, governanceSettings } from '@/features/board/queries';
import { requireUser } from '@/lib/auth/user';
import { can, orgModules, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.setup'))('title') };
}

export default async function GovernanceSettingsPage() {
  await requireUser('/governance/settings');
  const me = await requirePermission('governance.setup');
  const org = me.organization.id;
  const [settings, modules, categories, lists, t, tc] = await Promise.all([governanceSettings(org), orgModules(org), feeCategories(org), can('admin.parameters'), getTranslations('gov.setup'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <GovernanceSettingsForm settings={settings} categories={modules.includes('finance') ? categories : null} />
      {lists && <p className="text-sm text-muted-foreground">{t('lists')} <Link href="/admin/parameters/lists">{t('listsLink')}</Link></p>}
    </>
  );
}
