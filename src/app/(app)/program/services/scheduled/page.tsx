import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { ScheduleList } from '@/features/service-work/components/WorkLists';
import { listSchedules, serviceChoices } from '@/features/service-work/queries';
import { WORK_FILTERS, workSearch } from '@/features/service-work/search';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('scheduledTitle') };
}

export default async function ScheduledPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/services/scheduled');
  const me = await requirePermission('program.service.view');
  const q = parseListQuery(await searchParams, { filters: WORK_FILTERS, sorts: ['scheduled_on'] });
  const cancelled = q.filters.cancelled?.[0] === '1';
  const [choices, list, canAdd, t, tc] = await Promise.all([
    serviceChoices(me, await getLocale()), listSchedules(me, q), can('program.service.add'), getTranslations('work.svc'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title') }]} title={cancelled ? t('cancelledTitle') : t('scheduledTitle')}>
        <Button asChild variant="quiet">
          <Link href={cancelled ? '/program/services/scheduled' : '/program/services/scheduled?f_cancelled=1'} className="no-underline">{cancelled ? t('viewScheduled') : t('viewCancelled')}</Link>
        </Button>
      </PageHead>
      <SearchForm fields={workSearch(t, choices)} />
      <ScheduleList {...list} page={q.page} pageSize={q.size} sort={q.sort} names={choices} cancelled={cancelled} canAdd={canAdd} />
    </>
  );
}
