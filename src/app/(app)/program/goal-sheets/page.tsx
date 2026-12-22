import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { GoalSheetList } from '@/features/goal-sheets/components/GoalViews';
import { listGoalSheets } from '@/features/goal-sheets/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.goal'))('mine') };
}

/** "My Goal Sheets": the sheets this person looks after. `f_mine=0` shows everyone's. */
export default async function GoalSheetsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/goal-sheets');
  const me = await requirePermission('program.beneficiary.view');
  const q = parseListQuery(await searchParams, { filters: ['mine', 'status_id', 'owner_id', 'beneficiary_id', 'on'], sorts: ['name', 'starts_on'] });
  const all = q.filters.mine?.[0] === '0';
  const [lists, people, list, canAdd, t, tc] = await Promise.all([
    listValues(me.organization.id, ['goal_status'], await getLocale()), colleagues(me.organization.id), listGoalSheets(me, q), can('program.beneficiary.edit'),
    getTranslations('work.goal'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={all ? t('all') : t('mine')}>
        <Button asChild variant="quiet"><Link href={all ? '/program/goal-sheets' : '/program/goal-sheets?f_mine=0'} className="no-underline">{all ? t('mine') : t('all')}</Link></Button>
      </PageHead>
      <SearchForm
        fields={[
          { param: 'q', label: t('search'), type: 'text' },
          { param: 'f_status_id', label: t('status'), type: 'select', options: lists.goal_status.map((s) => ({ value: s.id, label: s.label })) },
          { param: 'f_on_from', label: t('startFrom'), type: 'date', advanced: true },
          { param: 'f_on_to', label: t('startTo'), type: 'date', advanced: true },
          ...(all ? [{ param: 'f_owner_id', label: t('owner'), type: 'select' as const, options: people.map((p) => ({ value: p.memberId, label: p.name })), advanced: true }] : []),
        ]}
      />
      <GoalSheetList {...list} page={q.page} pageSize={q.size} sort={q.sort} statuses={lists.goal_status} people={people} canAdd={canAdd} />
    </>
  );
}
