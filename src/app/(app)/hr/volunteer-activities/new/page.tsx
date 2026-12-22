import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ActivityForm } from '@/features/volunteers/components/ActivityViews';
import { activityChoices } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.act'))('add') };
}

export default async function NewActivityPage() {
  await requireUser('/hr/volunteer-activities/new');
  const me = await requirePermission('hr.volunteer.edit');
  const [choices, t, tc] = await Promise.all([activityChoices(me.organization.id, await getLocale()), getTranslations('hr.act'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/volunteer-activities' }]} title={t('add')} />
      <ActivityForm choices={choices} today={todayIST()} me={me.memberId} />
    </>
  );
}
