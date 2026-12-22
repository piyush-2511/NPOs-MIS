import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { PageHead } from '@/components/patterns/PageHead';
import { BranchForm } from '@/features/organisation/components/BranchForm';
import { branchNames, getBranch, stateNames } from '@/features/organisation/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.branches'))('edit') };
}

export default async function EditBranchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/admin/branches/${id}`);
  const me = await requirePermission('admin.branches');
  if (!z.string().uuid().safeParse(id).success) notFound();
  const org = me.organization.id;
  const [branch, branches, states, t] = await Promise.all([getBranch(me, id), branchNames(org), stateNames(org), getTranslations('admin')]);
  if (!branch) notFound();
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('branches.title'), href: '/admin/branches' }]} title={branch.name} />
      <BranchForm branch={branch} branches={branches} states={states} />
    </>
  );
}
