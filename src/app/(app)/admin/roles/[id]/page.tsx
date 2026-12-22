import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RolePermissions } from '@/features/roles/components/RolePermissions';
import { listRoles, permissionGroups } from '@/features/roles/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.roles'))('permissionsTitle') };
}

export default async function RolePermissionsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/admin/roles/${id}`);
  const me = await requirePermission('admin.users');
  const [roles, groups, t] = await Promise.all([listRoles(me), permissionGroups(), getTranslations('admin')]);
  const role = roles.find((r) => r.id === id);
  if (!role) notFound();
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('roles.title'), href: '/admin/roles' }]} title={role.name} />
      {/* The key starts the ticks afresh for another role, and after a save. */}
      <RolePermissions key={`${role.id}:${[...role.permissions].sort().join()}`} role={role} roles={roles} groups={groups} canChange={me.role.fullAccess} />
    </>
  );
}
