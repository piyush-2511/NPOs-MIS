import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { boardNames } from '@/features/board/queries';
import { openMeetings } from '@/features/meetings/queries';
import { ResolutionList } from '@/features/resolutions/components/ResolutionViews';
import { listResolutions, RESOLUTION_FILTERS, RESOLUTION_SORTS } from '@/features/resolutions/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { colleagues } from '@/lib/org/colleagues';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.res'))('title') };
}

export default async function ResolutionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/governance/resolutions');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const today = todayIST();
  const q = parseListQuery(await searchParams, { filters: RESOLUTION_FILTERS, sorts: RESOLUTION_SORTS });
  const [list, board, users, meetings, canEdit, t, tc] = await Promise.all([listResolutions(org, q), boardNames(org, today), colleagues(org), openMeetings(org, today), can('governance.meeting.edit'), getTranslations('gov.res'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'q', label: t('search'), type: 'text' }, { param: 'f_follow', label: t('follow'), type: 'select', options: [{ value: 'open', label: t('open') }, { value: 'done', label: t('done') }] },
        { param: 'f_decided_on_from', label: t('from'), type: 'date' }, { param: 'f_decided_on_to', label: t('to'), type: 'date' },
      ]} />
      <ResolutionList {...list} page={q.page} pageSize={q.size} sort={q.sort} board={board} people={users.map(({ memberId, name, active }) => ({ memberId, name, active }))} meetings={meetings} today={today} canEdit={canEdit} />
    </>
  );
}
