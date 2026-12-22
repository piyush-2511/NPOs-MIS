import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ActivityForm, AssignedTable } from '@/features/volunteers/components/ActivityViews';
import { activityChoices, getActivity, volunteerNames } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.act'))('activity') };
}

export default async function ActivityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/hr/volunteer-activities/${id}`);
  const me = await requirePermission('hr.volunteer.view');
  const a = await getActivity(me.organization.id, id);
  if (!a) notFound();
  const canEdit = await can('hr.volunteer.edit');
  const [choices, volunteers, t, tc] = await Promise.all([activityChoices(me.organization.id, await getLocale()), canEdit ? volunteerNames(me.organization.id) : [], getTranslations('hr.act'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/volunteer-activities' }]} title={choices.lists.volunteer_activity.find((x) => x.id === a.name_id)?.label ?? t('activity')} />
      <AssignedTable activity={a} volunteers={volunteers} canEdit={canEdit} />
      <ActivityForm activity={a} choices={choices} today={todayIST()} me={me.memberId} readOnly={!canEdit} />
    </>
  );
}
