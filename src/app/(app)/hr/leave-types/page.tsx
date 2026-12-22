import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { LeaveTypeList } from '@/features/leave/components/SetupViews';
import { leaveTypes } from '@/features/leave/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.ltype'))('title') };
}

export default async function LeaveTypesPage() {
  await requireUser('/hr/leave-types');
  const me = await requirePermission('hr.leave.view');
  const [rows, canEdit, t, tc] = await Promise.all([leaveTypes(me.organization.id), can('hr.setup'), getTranslations('hr.ltype'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <LeaveTypeList rows={rows} canEdit={canEdit} />
    </>
  );
}
