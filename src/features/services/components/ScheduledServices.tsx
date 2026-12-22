'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarClockIcon, CheckCircleIcon, XCircleIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { cancelServiceAction, exportSchedulesAction, rescheduleServiceAction } from '../actions';
import type { ScheduleRow, ServiceOptions } from '../queries';
import { SERVICE_STATUSES } from '../schema';
import { AvailDialog } from './AvailDialog';

/**
 * Service records: "All" (every status, filterable) or "Scheduled" (upcoming, with avail, reschedule and cancel).
 * A reschedule keeps the old row (status Rescheduled) linked to the new one.
 */
export function ScheduledServices({
  rows,
  total,
  page,
  size,
  view,
  options,
  canExport,
  today,
}: {
  rows: ScheduleRow[];
  total: number;
  page: number;
  size: number;
  view: 'all' | 'scheduled';
  options: ServiceOptions;
  canExport: boolean;
  today: string;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const sp = useSearchParams();
  const canManage = useCan('program.service.manage');
  const [pending, start] = useTransition();
  const [dialog, setDialog] = useState<{ kind: 'cancel' | 'reschedule'; row: ScheduleRow } | null>(null);
  const [value, setValue] = useState('');
  const columns: Column<ScheduleRow>[] = [
    {
      key: 'person',
      label: t('beneficiaries.name'),
      locked: true,
      cell: (r) =>
        r.person ? (
          <Link href={`/program/beneficiaries/${r.person.id}`} className="flex flex-col no-underline" onClick={(e) => e.stopPropagation()}>
            <span className="font-semibold">{r.person.name}</span>
            <span className="font-mono text-xs text-muted-foreground">{r.person.code}</span>
          </Link>
        ) : (
          '—'
        ),
    },
    { key: 'service', label: t('services.service'), cell: (r) => (lc === 'hi' && r.serviceNameHi) || r.serviceName },
    { key: 'program', label: t('beneficiaries.program'), cell: (r) => r.programName },
    { key: 'provider', label: t('services.provider'), cell: (r) => r.providerName ?? '—' },
    { key: 'scheduled_on', label: t('services.scheduledOn'), sortable: true, cell: (r) => formatDate(r.scheduledOn, lc) },
    {
      key: 'status',
      label: t('services.status'),
      sortable: true,
      cell: (r) => (
        <StatusChip
          status={r.status === 'scheduled' && r.scheduledOn < today ? 'overdue' : r.status}
          label={r.status === 'scheduled' && r.scheduledOn < today ? t('services.overdue') : t(`serviceStatuses.${r.status}`)}
        />
      ),
    },
    ...(canManage
      ? [
          {
            key: 'actions',
            label: t('services.actions'),
            cell: (r: ScheduleRow) =>
              r.status === 'scheduled' && r.person ? (
                <span className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                  <AvailDialog
                    beneficiary={{ id: r.person.id, name: r.person.name, programId: r.programId }}
                    schedule={{ id: r.id, programId: r.programId, serviceId: r.serviceId }}
                    options={options}
                    today={today}
                    trigger={
                      <Button size="icon" variant="ghost" aria-label={t('avail.title')}>
                        <CheckCircleIcon aria-hidden />
                      </Button>
                    }
                  />
                  <Button size="icon" variant="ghost" aria-label={t('services.reschedule')} onClick={() => (setValue(today), setDialog({ kind: 'reschedule', row: r }))}>
                    <CalendarClockIcon aria-hidden />
                  </Button>
                  <Button size="icon" variant="ghost" aria-label={t('services.cancel')} onClick={() => (setValue(''), setDialog({ kind: 'cancel', row: r }))}>
                    <XCircleIcon aria-hidden />
                  </Button>
                </span>
              ) : r.status === 'cancelled' ? (
                <span className="text-xs text-muted-foreground">{r.cancelReason}</span>
              ) : null,
          } satisfies Column<ScheduleRow>,
        ]
      : []),
  ];
  const s = sp.get('sort');
  return (
    <div className="flex flex-col gap-4">
      <FilterBar
        total={t('services.count', { n: total })}
        filters={[
          ...(view === 'all' ? [{ key: 'status', label: t('services.status'), type: 'multi' as const, options: SERVICE_STATUSES.map((x) => ({ value: x, label: t(`serviceStatuses.${x}`) })) }] : []),
          { key: 'program', label: t('beneficiaries.program'), type: 'multi', options: options.programs.map((p) => ({ value: p.id, label: p.name })) },
          { key: 'service', label: t('services.service'), type: 'multi', options: options.services.map((x) => ({ value: x.id, label: (lc === 'hi' && x.nameHi) || x.nameEn })) },
          { key: 'date', label: t('services.scheduledOn'), type: 'date' },
        ]}
      />
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey={`program:services:${view}`}
        sort={s ? { key: s.replace(/^-/, ''), dir: s.startsWith('-') ? 'desc' : 'asc' } : null}
        mobileTitle={(r) => r.person?.name ?? '—'}
        mobileSubtitle={(r) => `${(lc === 'hi' && r.serviceNameHi) || r.serviceName} · ${formatDate(r.scheduledOn, lc)} · ${t(`serviceStatuses.${r.status}`)}`}
        toolbar={canExport ? <ExportMenu onExport={(format) => exportSchedulesAction({ format, view, query: sp.toString() })} /> : null}
      />
      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{dialog?.kind === 'cancel' ? t('services.cancelTitle') : t('services.rescheduleTitle')}</DialogTitle>
            <DialogDescription>{dialog?.row.person?.name}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sv-dlg">{dialog?.kind === 'cancel' ? t('services.cancelReason') : t('services.newDate')}</Label>
            <Input id="sv-dlg" type={dialog?.kind === 'reschedule' ? 'date' : 'text'} value={value} onChange={(e) => setValue(e.target.value)} maxLength={300} />
          </div>
          <DialogFooter>
            <Button
              disabled={pending || !value}
              onClick={() =>
                dialog &&
                start(async () => {
                  const res =
                    dialog.kind === 'cancel'
                      ? await cancelServiceAction({ scheduleId: dialog.row.id, reason: value })
                      : await rescheduleServiceAction({ scheduleId: dialog.row.id, newDate: value });
                  if (!res.ok) return void toast.error(t(`errors.${Object.values(res.fieldErrors ?? {})[0] ?? res.error}`));
                  toast.success(dialog.kind === 'cancel' ? t('services.cancelled') : t('services.rescheduled'));
                  setDialog(null);
                  router.refresh();
                })
              }
            >
              {dialog?.kind === 'cancel' ? t('services.cancel') : t('services.reschedule')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
