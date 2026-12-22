import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { BranchForm } from '@/features/organisation/components/BranchForm';
import { branchNames, stateNames } from '@/features/organisation/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.branches'))('add') };
}

export default async function NewBranchPage() {
  await requireUser('/admin/branches/new');
  const { organization } = await requirePermission('admin.branches');
  const [branches, states, t] = await Promise.all([branchNames(organization.id), stateNames(organization.id), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('branches.title'), href: '/admin/branches' }]} title={t('branches.add')} />
      <BranchForm branches={branches} states={states} />
    </>
  );
}
