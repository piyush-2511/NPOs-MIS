import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { GoalSheetForm } from '@/features/goal-sheets/components/GoalViews';
import { getGoalSheet } from '@/features/goal-sheets/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.goal'))('sheet') };
}

export default async function GoalSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/goal-sheets/${id}`);
  const me = await requirePermission('program.beneficiary.view');
  const [saved, lists, people, canEdit, t, tc] = await Promise.all([
    getGoalSheet(me.organization.id, id), listValues(me.organization.id, ['goal_status'], await getLocale()), colleagues(me.organization.id),
    can('program.beneficiary.edit'), getTranslations('work.goal'), getTranslations('admin'),
  ]);
  if (!saved) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('mine'), href: '/program/goal-sheets' }]} title={saved.sheet.name} />
      <GoalSheetForm saved={saved} statuses={lists.goal_status} people={people} me={me.memberId} today={todayIST()} canEdit={canEdit} />
    </>
  );
}
