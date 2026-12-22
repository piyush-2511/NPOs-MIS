'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { exportSchedulesAction } from '../actions';
import type { ScheduleRow, ServiceOptions } from '../queries';

/** Services people received, with the outcome recorded at the time. */
export function AvailedServices({
  rows,
  total,
  page,
  size,
  options,
  canExport,
}: {
  rows: ScheduleRow[];
  total: number;
  page: number;
  size: number;
  options: ServiceOptions;
  canExport: boolean;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const sp = useSearchParams();
  const columns: Column<ScheduleRow>[] = [
    {
      key: 'person',
      label: t('beneficiaries.name'),
      locked: true,
      cell: (r) => (r.person ? <Link href={`/program/beneficiaries/${r.person.id}`}>{r.person.name}</Link> : '—'),
    },
    { key: 'service', label: t('services.service'), cell: (r) => (lc === 'hi' && r.serviceNameHi) || r.serviceName },
    { key: 'program', label: t('beneficiaries.program'), cell: (r) => r.programName },
    { key: 'availed_on', label: t('services.availedOn'), sortable: true, cell: (r) => (r.availedOn ? formatDate(r.availedOn, lc) : '—') },
    { key: 'quantity', label: t('services.quantity'), align: 'right', cell: (r) => <span className="font-mono">{r.quantity}</span> },
    {
      key: 'rating',
      label: t('services.outcomeRating'),
      cell: (r) =>
        r.outcomeRating ? (
          <StatusChip status={r.outcomeRating} label={t(`outcomes.${r.outcomeRating}`)} tone={r.outcomeRating === 'improved' ? 'ok' : r.outcomeRating === 'worse' ? 'bad' : 'neutral'} />
        ) : (
          '—'
        ),
    },
    { key: 'outcome', label: t('services.outcome'), cell: (r) => <span className="line-clamp-2 text-sm">{r.outcome ?? '—'}</span> },
  ];
  const s = sp.get('sort');
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        total={t('services.count', { n: total })}
        filters={[
          { key: 'program', label: t('beneficiaries.program'), type: 'multi', options: options.programs.map((p) => ({ value: p.id, label: p.name })) },
          { key: 'service', label: t('services.service'), type: 'multi', options: options.services.map((x) => ({ value: x.id, label: (lc === 'hi' && x.nameHi) || x.nameEn })) },
          { key: 'date', label: t('services.availedOn'), type: 'date' },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey="program:services:availed"
        sort={s ? { key: s.replace(/^-/, ''), dir: s.startsWith('-') ? 'desc' : 'asc' } : null}
        mobileTitle={(r) => r.person?.name ?? '—'}
        mobileSubtitle={(r) => `${(lc === 'hi' && r.serviceNameHi) || r.serviceName} · ${r.availedOn ? formatDate(r.availedOn, lc) : ''}`}
        toolbar={canExport ? <ExportMenu onExport={(format) => exportSchedulesAction({ format, view: 'availed', query: sp.toString() })} /> : null}
      />
    </div>
  );
}
