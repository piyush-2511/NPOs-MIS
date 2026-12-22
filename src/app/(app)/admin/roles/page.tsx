import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RolesList } from '@/features/roles/components/RolesList';
import { listRoles } from '@/features/roles/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.roles'))('title') };
}

export default async function RolesPage() {
  await requireUser('/admin/roles');
  const me = await requirePermission('admin.users');
  const [roles, t] = await Promise.all([listRoles(me), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('roles.title')} intro={t('roles.intro')} />
      <RolesList roles={roles} canChange={me.role.fullAccess} />
    </>
  );
}
