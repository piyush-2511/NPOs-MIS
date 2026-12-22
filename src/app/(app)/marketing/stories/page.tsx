import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { StoryList } from '@/features/stories/components/StoryViews';
import { listStories, storyChoices } from '@/features/stories/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.story'))('pageTitle') };
}

export default async function StoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/marketing/stories');
  const me = await requirePermission('marketing.content.view');
  const q = parseListQuery(await searchParams, { filters: ['kind_id', 'status_id', 'program_id'], sorts: ['title', 'updated_at'] });
  const [choices, list, edit, t, tc] = await Promise.all([storyChoices(me.organization.id, await getLocale()), listStories(me, q), can('marketing.content.edit'), getTranslations('mkt.story'), getTranslations('admin')]);
  const options = (l: { id: string; label: string }[]) => l.map((x) => ({ value: x.id, label: x.label }));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('pageTitle')} />
      <SearchForm fields={[{ param: 'q', label: t('title'), type: 'text' }, { param: 'f_kind_id', label: t('kind_id'), type: 'select', options: options(choices.lists.story_kind) }, { param: 'f_status_id', label: t('status_id'), type: 'select', options: options(choices.lists.story_status) },
        { param: 'f_program_id', label: t('program_id'), type: 'select', options: choices.programs.map((p) => ({ value: p.id, label: p.name })), advanced: true }]} />
      <StoryList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={edit} />
    </>
  );
}
