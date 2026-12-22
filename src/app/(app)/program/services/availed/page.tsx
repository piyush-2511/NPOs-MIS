import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { DeliveryList } from '@/features/service-work/components/WorkLists';
import { listDeliveries, serviceChoices } from '@/features/service-work/queries';
import { WORK_FILTERS, workSearch } from '@/features/service-work/search';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('availedTitle') };
}

export default async function AvailedPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/services/availed');
  const me = await requirePermission('program.service.view');
  const q = parseListQuery(await searchParams, { filters: WORK_FILTERS, sorts: ['starts_on'] });
  const [choices, list, canAdd, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), listDeliveries(me, q), can('program.service.add'), getTranslations('work.svc'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title') }]} title={t('availedTitle')} />
      <SearchForm fields={workSearch(t, choices, [
        { param: 'f_service_id', label: t('service'), type: 'select', options: choices.services.map((x) => ({ value: x.id, label: x.name })), advanced: true },
      ])} />
      <DeliveryList {...list} page={q.page} pageSize={q.size} sort={q.sort} names={choices} canAdd={canAdd} />
    </>
  );
}
