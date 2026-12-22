'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCheckIcon, PencilIcon, PlusIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, TextAreaField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatINR } from '@/lib/i18n/format';
import { cancelScheduleAction } from '../actions';
import type { DeliveryRow, ScheduleRow, ServiceChoices, Who } from '../queries';

type Table<T> = { rows: T[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null };
type Names = Pick<ServiceChoices, 'services' | 'providers'>;

/** The beneficiary's name with a link to their file, or the batch's name. */
export function WhoCell({ row }: { row: Who }) {
  const t = useTranslations('work.svc');
  if (row.beneficiary) return <Link href={`/program/beneficiaries/${row.beneficiary.id}`}>{row.beneficiary.name}</Link>;
  if (row.batch) return <span>{row.batch.name} <Badge tone="info">{t('batch')}</Badge></span>;
  return null;
}
const whoText = (row: Who) => row.beneficiary?.name ?? row.batch?.name ?? '';

export function ScheduleList({ names, cancelled, canAdd, ...table }: Table<ScheduleRow> & { names: Names; cancelled: boolean; canAdd: boolean }) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [cancelling, setCancelling] = useState<ScheduleRow | null>(null);
  const service = (id: string) => names.services.find((s) => s.id === id)?.name ?? '';
  const provider = (id: string | null) => names.providers.find((s) => s.id === id)?.name ?? '';
  const columns: Column<ScheduleRow>[] = [
    { key: 'scheduled_on', label: t('date'), cell: (s) => formatDate(s.scheduled_on, locale), sortable: true },
    { key: 'name', label: t('name'), cell: (s) => <WhoCell row={s} />, locked: true },
    { key: 'service', label: t('service'), cell: (s) => service(s.service_id) },
    { key: 'provider', label: t('provider'), cell: (s) => provider(s.provider_id) },
    cancelled
      ? { key: 'reason', label: t('cancelReason'), cell: (s) => s.cancel_reason }
      : { key: 'status', label: t('status'), cell: () => <Badge tone="warn">{t('state.scheduled')}</Badge> },
    ...(canAdd && !cancelled ? [{
      key: 'actions', label: tc('actions'), locked: true, cell: (s: ScheduleRow) => (
        <div className="flex gap-1">
          <Button asChild size="sm" variant="ghost"><Link href={`/program/services/availed/new?schedule=${s.id}`} aria-label={t('availNamed', { name: whoText(s) })}><CheckCheckIcon aria-hidden /></Link></Button>
          <Button size="sm" variant="ghost" onClick={() => setCancelling(s)} aria-label={t('cancelNamed', { name: whoText(s) })}><XIcon aria-hidden /></Button>
        </div>
      ),
    }] : []),
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(s) => s.id} viewKey="service-schedules" empty={t('noSchedules')}
        mobileTitle={(s) => whoText(s)} mobileSubtitle={(s) => `${formatDate(s.scheduled_on, locale)} · ${service(s.service_id)}`}
        toolbar={canAdd && <Button asChild><Link href="/program/services/scheduled/new" className="no-underline"><PlusIcon aria-hidden /> {t('scheduleService')}</Link></Button>}
      />
      {cancelling && <CancelDialog row={cancelling} service={service(cancelling.service_id)} onClose={() => setCancelling(null)} />}
    </>
  );
}

function CancelDialog({ row, service, onClose }: { row: ScheduleRow; service: string; onClose: () => void }) {
  const t = useTranslations('work.svc');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={t('cancelService')} intro={`${whoText(row)} · ${service}`} onClose={onClose} pending={pending} error={error} submitLabel={t('cancelService')}
      onSubmit={(v) => save(() => cancelScheduleAction({ id: row.id, cancel_reason: String(v.cancel_reason ?? '') }), () => { toast.success(t('cancelled')); onClose(); })}
    >
      <FormGrid narrow>
        <TextAreaField name="cancel_reason" label={t('cancelReason')} required rows={3} maxLength={500} error={fields.cancel_reason} wide />
      </FormGrid>
    </FormDialog>
  );
}

export function DeliveryList({ names, canAdd, ...table }: Table<DeliveryRow> & { names: Names; canAdd: boolean }) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const service = (id: string) => names.services.find((s) => s.id === id)?.name ?? '';
  const provider = (id: string | null) => names.providers.find((s) => s.id === id)?.name ?? '';
  const columns: Column<DeliveryRow>[] = [
    { key: 'starts_on', label: t('startDate'), cell: (s) => formatDate(s.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('endDate'), cell: (s) => formatDate(s.ends_on, locale) },
    { key: 'name', label: t('name'), cell: (s) => <WhoCell row={s} />, locked: true },
    { key: 'service', label: t('service'), cell: (s) => service(s.service_id) },
    { key: 'provider', label: t('provider'), cell: (s) => provider(s.provider_id) },
    { key: 'contribution', label: t('contribution'), cell: (s) => formatINR(s.contribution, locale) },
    { key: 'outcome', label: t('outcome'), cell: (s) => s.outcome ?? '' },
    ...(canAdd ? [{
      key: 'actions', label: tc('actions'), locked: true,
      cell: (s: DeliveryRow) => <Button asChild size="sm" variant="ghost"><Link href={`/program/services/availed/${s.id}`} aria-label={tc('editNamed', { name: whoText(s) })}><PencilIcon aria-hidden /></Link></Button>,
    }] : []),
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(s) => s.id} viewKey="service-deliveries" empty={t('noDeliveries')}
      mobileTitle={(s) => whoText(s)} mobileSubtitle={(s) => `${formatDate(s.starts_on, locale)} · ${service(s.service_id)}`}
      toolbar={canAdd && <Button asChild><Link href="/program/services/availed/new" className="no-underline"><PlusIcon aria-hidden /> {t('availService')}</Link></Button>}
    />
  );
}
