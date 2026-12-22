'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDaysIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { EmptyState } from '@/components/patterns/EmptyState';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { exportActivitiesAction } from '../actions';
import type { ActivityRow } from '../queries';
import { ACTIVITY_STATUSES } from '../schema';

export function ActivitiesTable({
  rows,
  total,
  page,
  size,
  programs,
  types,
  canExport,
  canCreate,
}: {
  rows: ActivityRow[];
  total: number;
  page: number;
  size: number;
  programs: { id: string; name: string }[];
  types: { key: string; label: string }[];
  canExport: boolean;
  canCreate: boolean;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const sp = useSearchParams();
  const typeLabel = new Map(types.map((x) => [x.key, x.label]));
  const columns: Column<ActivityRow>[] = [
    { key: 'start_date', label: t('activities.startDate'), sortable: true, cell: (r) => formatDate(r.startDate, lc) },
    { key: 'name', label: t('activities.name'), sortable: true, locked: true, cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'type', label: t('activities.type'), cell: (r) => typeLabel.get(r.activityType) ?? r.activityType },
    { key: 'program', label: t('beneficiaries.program'), cell: (r) => r.programName },
    { key: 'place', label: t('activities.place'), cell: (r) => r.placePath?.split(' › ').slice(-2).join(' › ') ?? '—' },
    { key: 'people', label: t('activities.people'), align: 'right', cell: (r) => <span className="font-mono">{formatNumber(r.registered + r.unregistered, lc)}</span> },
    { key: 'status', label: t('activities.status'), sortable: true, cell: (r) => <StatusChip status={r.status} label={t(`activityStatuses.${r.status}`)} /> },
  ];
  const s = sp.get('sort');
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        searchPlaceholder={t('activities.search')}
        total={t('activities.count', { n: total })}
        filters={[
          { key: 'program', label: t('beneficiaries.program'), type: 'multi', options: programs.map((p) => ({ value: p.id, label: p.name })) },
          { key: 'type', label: t('activities.type'), type: 'multi', options: types.map((x) => ({ value: x.key, label: x.label })) },
          { key: 'status', label: t('activities.status'), type: 'multi', options: ACTIVITY_STATUSES.map((x) => ({ value: x, label: t(`activityStatuses.${x}`) })) },
          { key: 'date', label: t('activities.startDate'), type: 'date' },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey="program:activities"
        sort={s ? { key: s.replace(/^-/, ''), dir: s.startsWith('-') ? 'desc' : 'asc' } : null}
        onRowClick={(r) => router.push(`/program/activities/${r.id}`)}
        rowLabel={(r) => t('activities.open', { name: r.name })}
        mobileTitle={(r) => r.name}
        mobileSubtitle={(r) => `${formatDate(r.startDate, lc)} · ${r.programName}`}
        toolbar={canExport ? <ExportMenu onExport={(format) => exportActivitiesAction({ format, query: sp.toString() })} /> : null}
        empty={
          <EmptyState
            icon={CalendarDaysIcon}
            title={t('activities.emptyTitle')}
            body={t('activities.emptyBody')}
            action={canCreate ? <Link href="/program/activities/new">{t('activities.add')}</Link> : undefined}
          />
        }
      />
    </div>
  );
}
