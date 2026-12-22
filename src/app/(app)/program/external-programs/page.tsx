import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { ExternalList } from '@/features/external-programs/components/ExternalViews';
import { externalChoices, listExternal } from '@/features/external-programs/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ext'))('title') };
}

export default async function ExternalProgramsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/external-programs');
  const me = await requirePermission('program.external.view');
  const q = parseListQuery(await searchParams, { filters: ['branch_id', 'department_id', 'category_id', 'program_id', 'on'], sorts: ['name', 'starts_on'] });
  const [choices, list, canEdit, t, tc] = await Promise.all([externalChoices(me, await getLocale()), listExternal(me, q), can('program.external.edit'), getTranslations('work.ext'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('search'), type: 'text' },
          { param: 'f_branch_id', label: t('branch'), type: 'select', options: choices.branches.map((x) => ({ value: x.id, label: x.name })) },
          { param: 'f_category_id', label: t('category'), type: 'select', options: choices.categories.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_on_from', label: t('startFrom'), type: 'date', advanced: true },
          { param: 'f_on_to', label: t('startTo'), type: 'date', advanced: true },
          { param: 'f_department_id', label: t('department'), type: 'select', options: choices.departments.map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_program_id', label: t('program'), type: 'select', options: choices.programs.map((x) => ({ value: x.id, label: x.name })), advanced: true },
        ]}
      />
      <ExternalList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={canEdit} />
    </>
  );
}
