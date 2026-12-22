import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { ProgramsList } from '@/features/program-list/components/ProgramsList';
import { listPrograms, programChoices } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.programs'))('title') };
}

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/programs');
  const me = await requirePermission('program.program.view');
  const q = parseListQuery(await searchParams, { filters: ['theme_id', 'branch_id', 'status_id', 'starts'], sorts: ['name', 'starts_on', 'ends_on'] });
  const [list, choices, canEdit, t, tc] = await Promise.all([
    listPrograms(me, q), getLocale().then((l) => programChoices(me, l)), can('program.program.edit'), getTranslations('finance.programs'), getTranslations('admin'),
  ]);
  const options = (a: { id: string; label?: string; name?: string }[]) => a.map((x) => ({ value: x.id, label: x.label ?? x.name ?? '' }));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('name'), type: 'text' },
          { param: 'f_theme_id', label: t('theme'), type: 'select', options: options(choices.themes) },
          { param: 'f_branch_id', label: t('branch'), type: 'select', options: options(choices.branches) },
          { param: 'f_status_id', label: t('status'), type: 'select', options: options(choices.statuses) },
          { param: 'f_starts_from', label: t('startsFrom'), type: 'date', advanced: true },
          { param: 'f_starts_to', label: t('startsTo'), type: 'date', advanced: true },
        ]}
      />
      <ProgramsList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={canEdit} />
    </>
  );
}
