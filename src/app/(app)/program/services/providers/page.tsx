import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { ProviderList } from '@/features/service-work/components/ProviderList';
import { listProviders, serviceChoices } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('providers') };
}

export default async function ProvidersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/services/providers');
  const me = await requirePermission('program.service.view');
  const q = parseListQuery(await searchParams, { filters: ['type_id', 'active'], sorts: ['code', 'name'] });
  const [{ lists, people }, list, canEdit, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), listProviders(me.organization.id, q), can('program.catalogue.manage'), getTranslations('work.svc'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title') }]} title={t('providers')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('providerName'), type: 'text' },
          { param: 'f_type_id', label: t('providerType'), type: 'select', options: lists.provider_type.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_active', label: tc('status'), type: 'select', options: [{ value: '1', label: tc('active') }, { value: '0', label: tc('inactive') }] },
        ]}
      />
      <ProviderList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={{ lists, people }} canEdit={canEdit} />
    </>
  );
}
