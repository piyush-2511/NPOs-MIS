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
import { scheduleServiceAction } from '../actions';
import type { ServiceOptions } from '../queries';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

/** Schedule a service for one person (right panel) or many (bulk scheduling passes several people). */
export function ScheduleDialog({
  beneficiaries,
  options,
  today,
  trigger,
}: {
  beneficiaries: { id: string; name: string; programId: string | null }[];
  options: ServiceOptions;
  today: string;
  trigger: React.ReactNode;
}) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [programId, setProgramId] = useState(beneficiaries[0]?.programId ?? options.programs[0]?.id ?? '');
  const [serviceId, setServiceId] = useState('');
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const services = options.services.filter((s) => !s.programIds.length || s.programIds.includes(programId));
  const providers = options.providers.filter((p) => !p.serviceIds.length || p.serviceIds.includes(serviceId));
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('schedule.title')}</DialogTitle>
          <DialogDescription>
            {beneficiaries.length === 1 ? t('schedule.forOne', { name: beneficiaries[0]!.name }) : t('schedule.forMany', { n: beneficiaries.length })}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await scheduleServiceAction({
                beneficiaryIds: beneficiaries.map((b) => b.id),
                programId,
                serviceId,
                providerId: fd.get('providerId'),
                scheduledOn: fd.get('scheduledOn'),
                quantity: fd.get('quantity') || 1,
                notes: fd.get('notes'),
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('schedule.done', { n: res.data.count }));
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sc-program">{t('beneficiaries.program')}</Label>
            <select id="sc-program" className={selectCls} value={programId} onChange={(e) => setProgramId(e.target.value)} required>
              {options.programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sc-service">{t('services.service')}</Label>
            <select id="sc-service" className={selectCls} value={serviceId} onChange={(e) => setServiceId(e.target.value)} required>
              <option value="">—</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {(hi && s.nameHi) || s.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sc-provider">{t('services.provider')}</Label>
            <select id="sc-provider" name="providerId" className={selectCls}>
              <option value="">—</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sc-date">{t('services.scheduledOn')}</Label>
            <Input id="sc-date" name="scheduledOn" type="date" defaultValue={today} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sc-qty">{t('services.quantity')}</Label>
            <Input id="sc-qty" name="quantity" inputMode="decimal" defaultValue="1" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="sc-notes">{t('services.notes')}</Label>
            <Textarea id="sc-notes" name="notes" maxLength={1000} />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending || !serviceId || !beneficiaries.length}>
              {t('schedule.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
