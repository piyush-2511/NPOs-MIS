import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';
import { SCHEDULE_SORTS, listSchedules, scheduleCounts, serviceOptions } from '@/features/services/queries';
import { ServicesTabs } from '@/features/services/components/ServicesTabs';
import { ScheduledServices } from '@/features/services/components/ScheduledServices';
import { BulkSchedule } from '@/features/services/components/BulkSchedule';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('services.title') };
}

export default async function ServicesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/program/services');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const q = parseListQuery(await searchParams, { filters: ['status', 'program', 'service', 'date'], sorts: SCHEDULE_SORTS });
  const [{ rows, total }, counts, options, perms, t] = await Promise.all([
    listSchedules(orgId, q),
    scheduleCounts(orgId),
    serviceOptions(orgId),
    getPermissions(orgId),
    getTranslations('program'),
  ]);
  const today = todayIST();
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('services.title')}</h1>
        <p className="text-muted-foreground">{t('services.intro')}</p>
      </div>
      <ServicesTabs counts={counts} />
      {hasPermission(perms, 'program.service.manage') && options.services.length > 0 && <BulkSchedule options={options} today={today} />}
      <ScheduledServices rows={rows} total={total} page={q.page} size={q.size} view="all" options={options} canExport={hasPermission(perms, 'data.export')} today={today} />
    </>
  );
}
