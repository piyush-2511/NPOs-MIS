import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { OrganisationForm } from '@/features/organisation/components/OrganisationForm';
import { getOrganisation, stateNames } from '@/features/organisation/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.org'))('title') };
}

export default async function OrganisationPage() {
  await requireUser('/admin/organisation');
  const me = await requirePermission('admin.organization');
  const [org, states, t] = await Promise.all([getOrganisation(me), stateNames(me.organization.id), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('org.title')} />
      <OrganisationForm org={org} states={states} />
    </>
  );
}
