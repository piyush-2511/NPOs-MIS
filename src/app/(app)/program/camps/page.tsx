import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { CampList } from '@/features/camps/components/CampViews';
import { campChoices, listCamps } from '@/features/camps/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.camp'))('title') };
}

export default async function CampsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/camps');
  const me = await requirePermission('program.camp.view');
  const q = parseListQuery(await searchParams, { filters: ['branch_id', 'department_id', 'provider_id', 'program_id', 'type_id', 'on'], sorts: ['name', 'starts_on'] });
  const [choices, list, canEdit, t, tc] = await Promise.all([campChoices(me, await getLocale()), listCamps(me, q), can('program.camp.edit'), getTranslations('work.camp'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('name'), type: 'text' },
          { param: 'f_branch_id', label: t('branch'), type: 'select', options: choices.branches.map((x) => ({ value: x.id, label: x.name })) },
          { param: 'f_department_id', label: t('department'), type: 'select', options: choices.departments.map((x) => ({ value: x.id, label: x.name })) },
          { param: 'f_on_from', label: t('startFrom'), type: 'date', advanced: true },
          { param: 'f_on_to', label: t('startTo'), type: 'date', advanced: true },
          { param: 'f_provider_id', label: t('provider'), type: 'select', options: choices.providers.map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_type_id', label: t('type'), type: 'select', options: choices.types.map((x) => ({ value: x.id, label: x.label })), advanced: true },
          { param: 'f_program_id', label: t('program'), type: 'select', options: choices.programs.map((x) => ({ value: x.id, label: x.name })), advanced: true },
        ]}
      />
      <CampList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={canEdit} />
    </>
  );
}
