import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { GoalSheetForm } from '@/features/goal-sheets/components/GoalViews';
import { whoIs } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.goal'))('add') };
}

export default async function NewGoalSheetPage({ searchParams }: { searchParams: Promise<{ beneficiary?: string }> }) {
  await requireUser('/program/goal-sheets/new');
  const me = await requirePermission('program.beneficiary.edit');
  const { beneficiary } = await searchParams;
  const [lists, people, fixed, t, tc] = await Promise.all([
    listValues(me.organization.id, ['goal_status'], await getLocale()), colleagues(me.organization.id),
    beneficiary && /^[0-9a-f-]{36}$/i.test(beneficiary) ? whoIs(me.organization.id, 'beneficiary', beneficiary) : null, getTranslations('work.goal'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('mine'), href: '/program/goal-sheets' }]} title={t('add')} />
      <GoalSheetForm fixed={fixed} statuses={lists.goal_status} people={people} me={me.memberId} today={todayIST()} canEdit />
    </>
  );
}
