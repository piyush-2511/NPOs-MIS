'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { availServiceAction } from '../actions';
import type { ServiceOptions } from '../queries';
import { OUTCOME_RATINGS } from '../schema';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

/** Record that a person received a service, with the outcome. Either completes a scheduled row or records one now. */
export function AvailDialog({
  beneficiary,
  schedule,
  options,
  today,
  trigger,
}: {
  beneficiary: { id: string; name: string; programId: string | null };
  schedule?: { id: string; programId: string; serviceId: string };
  options: ServiceOptions;
  today: string;
  trigger: React.ReactNode;
}) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [programId, setProgramId] = useState(schedule?.programId ?? beneficiary.programId ?? options.programs[0]?.id ?? '');
  const [serviceId, setServiceId] = useState(schedule?.serviceId ?? '');
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const services = options.services.filter((s) => !s.programIds.length || s.programIds.includes(programId));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('avail.title')}</DialogTitle>
          <DialogDescription>{t('avail.intro', { name: beneficiary.name })}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await availServiceAction({
                scheduleId: schedule?.id,
                beneficiaryId: beneficiary.id,
                programId,
                serviceId,
                providerId: fd.get('providerId'),
                availedOn: fd.get('availedOn'),
                quantity: fd.get('quantity') || 1,
                outcome: fd.get('outcome'),
                outcomeRating: fd.get('outcomeRating'),
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('avail.done'));
              setOpen(false);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(`errors.${error}`)}
            </p>
          )}
          {!schedule && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="av-program">{t('beneficiaries.program')}</Label>
                <select id="av-program" className={selectCls} value={programId} onChange={(e) => setProgramId(e.target.value)} required>
                  {options.programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="av-service">{t('services.service')}</Label>
                <select id="av-service" className={selectCls} value={serviceId} onChange={(e) => setServiceId(e.target.value)} required>
                  <option value="">—</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {(hi && s.nameHi) || s.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="av-provider">{t('services.provider')}</Label>
            <select id="av-provider" name="providerId" className={selectCls}>
              <option value="">—</option>
              {options.providers
                .filter((p) => !p.serviceIds.length || p.serviceIds.includes(serviceId))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="av-date">{t('services.availedOn')}</Label>
            <Input id="av-date" name="availedOn" type="date" max={today} defaultValue={today} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="av-qty">{t('services.quantity')}</Label>
            <Input id="av-qty" name="quantity" inputMode="decimal" defaultValue="1" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="av-rating">{t('services.outcomeRating')}</Label>
            <select id="av-rating" name="outcomeRating" className={selectCls}>
              <option value="">—</option>
              {OUTCOME_RATINGS.map((r) => (
                <option key={r} value={r}>
                  {t(`outcomes.${r}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="av-outcome">{t('services.outcome')}</Label>
            <Textarea id="av-outcome" name="outcome" maxLength={2000} />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending || !serviceId}>
              {t('avail.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
