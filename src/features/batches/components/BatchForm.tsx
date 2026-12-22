'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { saveBatchAction } from '../actions';
import type { BatchDetail } from '../queries';
import { BATCH_STATUSES } from '../schema';

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';
type Opt = { id: string; name: string };

/** A batch (cohort) of a program: dates, place, facilitator, seats and the attendance needed to complete. */
export function BatchForm({ batch, programs, branches, members, trigger }: { batch?: BatchDetail; programs: Opt[]; branches: Opt[]; members: Opt[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<PickedPlace | null>(batch?.placeId && batch.placePath ? { id: batch.placeId, path: batch.placePath, level: 'village' } : null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{batch ? t('batches.editTitle') : t('batches.newTitle')}</DialogTitle>
          <DialogDescription>{t('batches.formIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveBatchAction({
                batchId: batch?.id,
                programId: fd.get('programId'),
                code: fd.get('code'),
                name: fd.get('name'),
                branchId: fd.get('branchId') ?? '',
                placeId: place?.id ?? '',
                facilitatorMemberId: fd.get('facilitatorMemberId'),
                startDate: fd.get('startDate'),
                endDate: fd.get('endDate'),
                capacity: fd.get('capacity') || undefined,
                scheduleNote: fd.get('scheduleNote'),
                minAttendancePct: fd.get('minAttendancePct'),
                status: fd.get('status'),
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('batches.saved'));
              setOpen(false);
              router.push(`/program/batches/${res.data.id}`);
              router.refresh();
            })
          }
        >
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{t(`errors.${error}`)}</p>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-code">{t('batches.code')}</Label>
            <Input id="bt-code" name="code" defaultValue={batch?.code} required className="font-mono uppercase" maxLength={24} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-name">{t('batches.name')}</Label>
            <Input id="bt-name" name="name" defaultValue={batch?.name} required maxLength={160} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-program">{t('beneficiaries.program')}</Label>
            <select id="bt-program" name="programId" defaultValue={batch?.programId ?? programs[0]?.id} className={selectCls}>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-fac">{t('batches.facilitator')}</Label>
            <select id="bt-fac" name="facilitatorMemberId" defaultValue={batch?.facilitatorMemberId ?? ''} className={selectCls}>
              <option value="">—</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-start">{t('batches.start')}</Label>
            <Input id="bt-start" name="startDate" type="date" defaultValue={batch?.startDate} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-end">{t('batches.end')}</Label>
            <Input id="bt-end" name="endDate" type="date" defaultValue={batch?.endDate ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-cap">{t('batches.capacity')}</Label>
            <Input id="bt-cap" name="capacity" inputMode="numeric" defaultValue={batch?.capacity ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-min">{t('batches.minAttendance')}</Label>
            <Input id="bt-min" name="minAttendancePct" inputMode="numeric" defaultValue={batch?.minAttendancePct ?? 75} />
          </div>
          {branches.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bt-branch">{t('beneficiaries.branch')}</Label>
              <select id="bt-branch" name="branchId" defaultValue={batch?.branchId ?? ''} className={selectCls}>
                <option value="">—</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bt-status">{t('batches.status')}</Label>
            <select id="bt-status" name="status" defaultValue={batch?.status ?? 'planned'} className={selectCls}>
              {BATCH_STATUSES.map((s) => <option key={s} value={s}>{t(`batchStatuses.${s}`)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="bt-sched">{t('batches.schedule')}</Label>
            <Input id="bt-sched" name="scheduleNote" defaultValue={batch?.scheduleNote ?? ''} maxLength={300} placeholder={t('batches.scheduleHint')} />
          </div>
          <div className="sm:col-span-2">
            <PlacePicker id="bt-place" label={t('batches.place')} value={place} onChange={setPlace} minLevel="block" />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>{t('batches.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
