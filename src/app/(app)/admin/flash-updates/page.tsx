import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { FlashUpdatesList } from '@/features/flash-updates/components/FlashUpdatesList';
import { listFlashUpdates } from '@/features/flash-updates/queries';
import { AUDIENCES } from '@/features/flash-updates/schema';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayInIndia } from '@/lib/i18n/format';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.flash'))('title') };
}

export default async function FlashUpdatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/admin/flash-updates');
  const me = await requirePermission('admin.flash_updates');
  const q = parseListQuery(await searchParams, { filters: ['audience', 'dates'], sorts: ['name', 'starts_on', 'ends_on'] });
  const [data, t] = await Promise.all([listFlashUpdates(me, q), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('flash.title')} intro={t('flash.intro')} />
      <SearchForm
        fields={[
          { param: 'f_audience', label: t('flash.audience'), type: 'select', options: AUDIENCES.map((a) => ({ value: a, label: t(`flash.audiences.${a}`) })) },
          { param: 'f_dates_from', label: t('flash.from'), type: 'date' },
          { param: 'f_dates_to', label: t('flash.to'), type: 'date' },
        ]}
      />
      <FlashUpdatesList {...data} page={q.page} pageSize={q.size} sort={q.sort} today={todayInIndia()} />
    </>
  );
}
