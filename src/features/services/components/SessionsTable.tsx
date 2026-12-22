'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FilterBar } from '@/components/patterns/FilterBar';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { saveSessionAction } from '../actions';
import type { ServiceOptions, SessionRow } from '../queries';
import { SESSION_STATUSES } from '../schema';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

function SessionDialog({ options, branches, batches, defaultBatch, today }: { options: ServiceOptions; branches: { id: string; name: string }[]; batches: { id: string; name: string; programId: string }[]; defaultBatch?: string; today: string }) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(!!defaultBatch);
  const [programId, setProgramId] = useState(batches.find((b) => b.id === defaultBatch)?.programId ?? options.programs[0]?.id ?? '');
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon aria-hidden /> {t('sessions.add')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('sessions.newTitle')}</DialogTitle>
          <DialogDescription>{t('sessions.intro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveSessionAction({
                programId,
                serviceId: fd.get('serviceId'),
                providerId: fd.get('providerId'),
                branchId: fd.get('branchId'),
                batchId: fd.get('batchId') ?? '',
                placeId: place?.id ?? '',
                title: fd.get('title'),
                sessionDate: fd.get('sessionDate'),
                startTime: fd.get('startTime'),
                capacity: fd.get('capacity') || undefined,
                notes: fd.get('notes'),
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('sessions.saved'));
              setOpen(false);
              router.push(`/program/services/sessions?session=${res.data.id}`);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ss-title">{t('sessions.title_')}</Label>
            <Input id="ss-title" name="title" required maxLength={160} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-program">{t('beneficiaries.program')}</Label>
            <select id="ss-program" className={selectCls} value={programId} onChange={(e) => setProgramId(e.target.value)}>
              {options.programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-service">{t('services.service')}</Label>
            <select id="ss-service" name="serviceId" className={selectCls} required>
              <option value="">—</option>
              {options.services
                .filter((s) => !s.programIds.length || s.programIds.includes(programId))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {(hi && s.nameHi) || s.nameEn}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-provider">{t('services.provider')}</Label>
            <select id="ss-provider" name="providerId" className={selectCls}>
              <option value="">—</option>
              {options.providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          {batches.some((b) => b.programId === programId) && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ss-batch">{t('batches.batch')}</Label>
              <select id="ss-batch" name="batchId" defaultValue={defaultBatch ?? ''} className={selectCls}>
                <option value="">—</option>
                {batches.filter((b) => b.programId === programId).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
          )}
          {branches.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ss-branch">{t('beneficiaries.branch')}</Label>
              <select id="ss-branch" name="branchId" className={selectCls}>
                <option value="">—</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-date">{t('sessions.date')}</Label>
            <Input id="ss-date" name="sessionDate" type="date" defaultValue={today} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-time">{t('sessions.time')}</Label>
            <Input id="ss-time" name="startTime" type="time" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ss-cap">{t('sessions.capacity')}</Label>
            <Input id="ss-cap" name="capacity" inputMode="numeric" />
          </div>
          <div className="sm:col-span-2">
            <PlacePicker id="ss-place" label={t('sessions.place')} value={place} onChange={setPlace} minLevel="block" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ss-notes">{t('services.notes')}</Label>
            <Textarea id="ss-notes" name="notes" maxLength={2000} />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {t('sessions.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Group sessions (camps, therapy days, classes) with how many attended. Opening one shows the attendance roster. */
export function SessionsTable({
  rows,
  total,
  page,
  size,
  options,
  branches,
  batches = [],
  defaultBatch,
  today,
}: {
  batches?: { id: string; name: string; programId: string }[];
  defaultBatch?: string;
  rows: SessionRow[];
  total: number;
  page: number;
  size: number;
  options: ServiceOptions;
  branches: { id: string; name: string }[];
  today: string;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const sp = useSearchParams();
  const canManage = useCan('program.service.manage');
  const columns: Column<SessionRow>[] = [
    { key: 'date', label: t('sessions.date'), cell: (r) => `${formatDate(r.sessionDate, lc)}${r.startTime ? ` ${r.startTime.slice(0, 5)}` : ''}` },
    { key: 'title', label: t('sessions.title_'), locked: true, cell: (r) => <span className="font-semibold">{r.title}</span> },
    { key: 'service', label: t('services.service'), cell: (r) => r.serviceName },
    { key: 'program', label: t('beneficiaries.program'), cell: (r) => r.programName },
    { key: 'place', label: t('sessions.place'), cell: (r) => r.placePath?.split(' › ').slice(-2).join(' › ') ?? '—' },
    { key: 'present', label: t('sessions.present'), align: 'right', cell: (r) => <span className="font-mono">{r.capacity ? `${r.present}/${r.capacity}` : r.present}</span> },
    { key: 'status', label: t('services.status'), cell: (r) => <StatusChip status={r.status} label={t(`sessionStatuses.${r.status}`)} /> },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <FilterBar
          total={t('sessions.count', { n: total })}
          filters={[
            { key: 'program', label: t('beneficiaries.program'), type: 'multi', options: options.programs.map((p) => ({ value: p.id, label: p.name })) },
            { key: 'status', label: t('services.status'), type: 'multi', options: SESSION_STATUSES.map((s) => ({ value: s, label: t(`sessionStatuses.${s}`) })) },
            { key: 'date', label: t('sessions.date'), type: 'date' },
          ]}
        />
        {canManage && <SessionDialog options={options} branches={branches} batches={batches} defaultBatch={defaultBatch} today={today} />}
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        total={total}
        page={page}
        pageSize={size}
        viewKey="program:sessions"
        onRowClick={(r) => {
          const p = new URLSearchParams(sp.toString());
          p.set('session', r.id);
          router.push(`/program/services/sessions?${p.toString()}`);
        }}
        rowLabel={(r) => t('sessions.open', { title: r.title })}
        mobileTitle={(r) => r.title}
        mobileSubtitle={(r) => `${formatDate(r.sessionDate, lc)} · ${r.present}`}
      />
    </div>
  );
}
