'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { UsersIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { EmptyState } from '@/components/patterns/EmptyState';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { useRightPanel } from '@/components/shell/RightPanelContext';
import { ageOn } from '@/lib/program/dedupe';
import { formatDate } from '@/lib/i18n/format';
import type { ServiceOptions } from '@/features/services/queries';
import { exportBeneficiariesAction } from '../actions';
import type { BeneficiaryRow } from '../queries';
import { BENEFICIARY_STATUSES, CONSENT_STATUSES, SEXES } from '../schema';
import { BeneficiaryRightPanel } from './BeneficiaryRightPanel';
import { IdCardButton } from './IdCardButton';

/** Beneficiary list: filters, scope-limited rows, right panel with actions, bulk ID cards, export. */
export function BeneficiariesTable({
  rows,
  total,
  page,
  size,
  programs,
  options,
  canExport,
  canCreate,
  today,
}: {
  rows: BeneficiaryRow[];
  total: number;
  page: number;
  size: number;
  programs: { id: string; name: string }[];
  options: ServiceOptions;
  canExport: boolean;
  canCreate: boolean;
  today: string;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const sp = useSearchParams();
  const panel = useRightPanel();
  const columns: Column<BeneficiaryRow>[] = [
    { key: 'code', label: t('beneficiaries.code'), sortable: true, cell: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'full_name', label: t('beneficiaries.name'), sortable: true, locked: true, cell: (r) => <span className="font-semibold">{r.fullName}</span> },
    { key: 'sex', label: t('beneficiaries.sex'), cell: (r) => t(`sexes.${r.sex}`) },
    { key: 'dob', label: t('beneficiaries.age'), sortable: true, align: 'right', cell: (r) => (r.dob ? ageOn(r.dob, today) : '—') },
    { key: 'village', label: t('beneficiaries.village'), cell: (r) => <span className="text-sm">{r.placePath?.split(' › ').slice(-2).join(' › ') ?? '—'}</span> },
    { key: 'program', label: t('beneficiaries.program'), cell: (r) => r.programName ?? '—' },
    {
      key: 'consent',
      label: t('beneficiaries.consent'),
      cell: (r) => (
        <StatusChip status={r.consentStatus} label={t(`consentStatuses.${r.consentStatus}`)} tone={r.consentStatus === 'missing' || r.consentStatus === 'withdrawn' ? 'warn' : 'ok'} />
      ),
    },
    { key: 'registered_on', label: t('beneficiaries.registered'), sortable: true, cell: (r) => formatDate(r.registeredOn, lc) },
  ];
  const s = sp.get('sort');
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        searchPlaceholder={t('beneficiaries.search')}
        total={t('beneficiaries.count', { n: total })}
        filters={[
          { key: 'program', label: t('beneficiaries.program'), type: 'multi', options: programs.map((p) => ({ value: p.id, label: p.name })) },
          { key: 'sex', label: t('beneficiaries.sex'), type: 'multi', options: SEXES.map((x) => ({ value: x, label: t(`sexes.${x}`) })) },
          { key: 'consent', label: t('beneficiaries.consent'), type: 'multi', options: CONSENT_STATUSES.map((x) => ({ value: x, label: t(`consentStatuses.${x}`) })) },
          { key: 'status', label: t('beneficiaries.status'), type: 'multi', options: BENEFICIARY_STATUSES.map((x) => ({ value: x, label: t(`beneficiaryStatuses.${x}`) })) },
          { key: 'registered', label: t('beneficiaries.registered'), type: 'date' },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey="program:beneficiaries"
        selectable
        bulkActions={(selected) => <IdCardButton ids={selected.map((r) => r.id)} />}
        sort={s ? { key: s.replace(/^-/, ''), dir: s.startsWith('-') ? 'desc' : 'asc' } : null}
        onRowClick={(r) => panel.open({ title: r.fullName, subtitle: r.code, body: <BeneficiaryRightPanel person={r} options={options} today={today} /> })}
        rowLabel={(r) => t('beneficiaries.open', { name: r.fullName })}
        mobileTitle={(r) => r.fullName}
        mobileSubtitle={(r) => `${r.code} · ${r.placePath?.split(' › ').pop() ?? ''}`}
        toolbar={canExport ? <ExportMenu onExport={(format) => exportBeneficiariesAction({ format, query: sp.toString() })} /> : null}
        empty={
          <EmptyState
            icon={UsersIcon}
            title={t('beneficiaries.emptyTitle')}
            body={t('beneficiaries.emptyBody')}
            action={canCreate ? <Link href="/program/beneficiaries/new">{t('beneficiaries.register')}</Link> : undefined}
          />
        }
      />
    </div>
  );
}
