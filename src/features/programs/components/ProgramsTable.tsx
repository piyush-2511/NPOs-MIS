'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { FolderKanbanIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { EmptyState } from '@/components/patterns/EmptyState';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { exportProgramsAction } from '../actions';
import type { ProgramRow } from '../queries';
import { PROGRAM_STATUSES } from '../schema';

const TONE = { draft: 'idea', active: 'ok', on_hold: 'warn', completed: 'info', closed: 'neutral' } as const;

export function ProgramsTable({
  rows,
  total,
  page,
  size,
  focusAreas,
  canExport,
}: {
  rows: ProgramRow[];
  total: number;
  page: number;
  size: number;
  focusAreas: { key: string; label: string }[];
  canExport: boolean;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const sp = useSearchParams();
  const focus = new Map(focusAreas.map((f) => [f.key, f.label]));
  const columns: Column<ProgramRow>[] = [
    { key: 'code', label: t('programs.code'), sortable: true, cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'name', label: t('programs.name'), sortable: true, locked: true, cell: (r) => <span className="font-semibold">{r.name}</span> },
    { key: 'focus', label: t('programs.focus'), cell: (r) => (r.focusArea ? (focus.get(r.focusArea) ?? r.focusArea) : '—') },
    { key: 'coordinator', label: t('programs.coordinator'), cell: (r) => r.coordinator ?? '—' },
    { key: 'people', label: t('programs.beneficiaries'), align: 'right', cell: (r) => <span className="font-mono">{formatNumber(r.beneficiaries, lc)}</span> },
    { key: 'start_date', label: t('programs.startDate'), sortable: true, cell: (r) => (r.startDate ? formatDate(r.startDate, lc) : '—') },
    { key: 'status', label: t('programs.status'), sortable: true, cell: (r) => <StatusChip status={r.status} label={t(`programStatuses.${r.status}`)} tone={TONE[r.status]} /> },
  ];
  const s = sp.get('sort');
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        searchPlaceholder={t('programs.search')}
        total={t('programs.count', { n: total })}
        filters={[
          { key: 'status', label: t('programs.status'), type: 'multi', options: PROGRAM_STATUSES.map((x) => ({ value: x, label: t(`programStatuses.${x}`) })) },
          { key: 'focus', label: t('programs.focus'), type: 'multi', options: focusAreas.map((f) => ({ value: f.key, label: f.label })) },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey="program:programs"
        sort={s ? { key: s.replace(/^-/, ''), dir: s.startsWith('-') ? 'desc' : 'asc' } : null}
        onRowClick={(r) => router.push(`/program/programs/${r.id}`)}
        rowLabel={(r) => t('programs.open', { name: r.name })}
        mobileTitle={(r) => r.name}
        mobileSubtitle={(r) => `${r.code} · ${t(`programStatuses.${r.status}`)}`}
        toolbar={canExport ? <ExportMenu onExport={(format) => exportProgramsAction({ format, query: sp.toString() })} /> : null}
        empty={<EmptyState icon={FolderKanbanIcon} title={t('programs.emptyTitle')} body={t('programs.emptyBody')} />}
      />
    </div>
  );
}
