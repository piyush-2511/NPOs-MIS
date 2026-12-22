import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { CatalogueList } from '@/features/service-work/components/CatalogueList';
import { listCatalogue, serviceChoices } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('catalogue') };
}

export default async function ServicesCataloguePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/admin/services-catalogue');
  const me = await requirePermission('program.catalogue.manage');
  const q = parseListQuery(await searchParams, { filters: ['type_id', 'department_id', 'active'], sorts: ['code', 'name'] });
  const [{ departments, lists }, list, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), listCatalogue(me.organization.id, q), getTranslations('work.svc'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tc('crumb') }]} title={t('catalogue')} intro={t('catalogueIntro')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('name'), type: 'text' },
          { param: 'f_type_id', label: t('type'), type: 'select', options: lists.service_type.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_department_id', label: t('department'), type: 'select', options: departments.map((x) => ({ value: x.id, label: x.name })) },
          { param: 'f_active', label: tc('status'), type: 'select', options: [{ value: '1', label: tc('active') }, { value: '0', label: tc('inactive') }] },
        ]}
      />
      <CatalogueList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={{ departments, lists }} />
    </>
  );
}
