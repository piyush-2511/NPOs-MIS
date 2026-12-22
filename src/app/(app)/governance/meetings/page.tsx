import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { MeetingList } from '@/features/meetings/components/MeetingViews';
import { listMeetings, MEETING_FILTERS, MEETING_SORTS } from '@/features/meetings/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { activeOptions } from '@/lib/forms/options';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.meet'))('title') };
}

export default async function MeetingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/governance/meetings');
  const me = await requirePermission('governance.view');
  const q = parseListQuery(await searchParams, { filters: MEETING_FILTERS, sorts: MEETING_SORTS });
  const [list, { meeting_type: types }, canEdit, t, tc] = await Promise.all([listMeetings(me.organization.id, q), listValues(me.organization.id, ['meeting_type'], await getLocale()), can('governance.meeting.edit'), getTranslations('gov.meet'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'q', label: t('meeting'), type: 'text' }, { param: 'f_type_id', label: t('type'), type: 'select', options: activeOptions(types, (x) => x.label) },
        { param: 'f_status', label: t('status'), type: 'select', options: (['scheduled', 'held', 'cancelled'] as const).map((k) => ({ value: k, label: t(`statuses.${k}`) })) },
        { param: 'f_meets_on_from', label: t('from'), type: 'date', advanced: true }, { param: 'f_meets_on_to', label: t('to'), type: 'date', advanced: true },
      ]} />
      <MeetingList {...list} page={q.page} pageSize={q.size} sort={q.sort} types={types} canEdit={canEdit} />
    </>
  );
}
