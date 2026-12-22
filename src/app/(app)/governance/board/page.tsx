import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { BoardList } from '@/features/board/components/BoardViews';
import { boardIds, boardMembers } from '@/features/board/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { activeOptions } from '@/lib/forms/options';
import { termState } from '@/lib/governance/status';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.board'))('title') };
}

export default async function BoardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/governance/board');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const today = todayIST();
  const canEdit = await can('governance.board.edit');
  const q = parseListQuery(await searchParams, { filters: ['role_id', 'state'], sorts: [] });
  const [all, ids, { board_role: roles }, t, tc] = await Promise.all([boardMembers(org), canEdit ? boardIds(org) : [], listValues(org, ['board_role'], await getLocale()), getTranslations('gov.board'), getTranslations('admin')]);
  const past = (b: (typeof all)[number]) => termState(today, b.starts_on, b.ends_on) === 'past';
  const state = q.filters.state?.[0];
  const rows = all
    .filter((b) => (!q.q || b.name.toLowerCase().includes(q.q.toLowerCase())) && (!q.filters.role_id || b.role_id === q.filters.role_id[0]) && (state === 'past' ? past(b) : state === 'all' || !past(b)))
    .sort((a, b) => Number(past(a)) - Number(past(b)) || roles.findIndex((r) => r.id === a.role_id) - roles.findIndex((r) => r.id === b.role_id) || a.name.localeCompare(b.name));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'q', label: t('name'), type: 'text' }, { param: 'f_role_id', label: t('role'), type: 'select', options: activeOptions(roles, (r) => r.label) },
        { param: 'f_state', label: t('show'), type: 'select', options: [{ value: 'past', label: t('showPast') }, { value: 'all', label: t('showAll') }] },
      ]} />
      <BoardList rows={rows} ids={ids} roles={roles} canEdit={canEdit} today={today} />
    </>
  );
}
