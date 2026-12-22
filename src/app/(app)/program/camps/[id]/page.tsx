import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { CampHead, CampMembers } from '@/features/camps/components/CampViews';
import { campChoices, campMembers, getCamp } from '@/features/camps/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.camp'))('camp') };
}

export default async function CampPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/camps/${id}`);
  const me = await requirePermission('program.camp.view');
  const [found, choices, members, canEdit, t, tc] = await Promise.all([
    getCamp(me.organization.id, id), campChoices(me, await getLocale()), campMembers(id), can('program.camp.edit'), getTranslations('work.camp'), getTranslations('admin'),
  ]);
  if (!found) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/camps' }]} title={found.camp.name} />
      <CampHead camp={found.camp} place={found.place} choices={choices} today={todayIST()} canEdit={canEdit} />
      <CampMembers campId={id} members={members} canEdit={canEdit} />
    </>
  );
}
