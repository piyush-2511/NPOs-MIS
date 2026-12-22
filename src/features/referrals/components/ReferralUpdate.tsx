'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { updateReferralAction } from '../actions';
import type { ReferralRow } from '../queries';
import { REFERRAL_STATUSES } from '../schema';

/** Move a referral along: applied (with the application number), approved, benefit received (value), rejected. */
export function ReferralUpdate({ r, today, trigger }: { r: ReferralRow; today: string; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(r.status);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const needsOutcome = status === 'received' || status === 'rejected';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('referrals.update')}</DialogTitle>
          <DialogDescription>{[r.person?.name ?? '', r.externalName].join(' · ')}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" action={(fd) => start(async () => {
          setError(undefined);
          const res = await updateReferralAction({ referralId: r.id, status, applicationRef: fd.get('applicationRef'), benefitValue: fd.get('benefitValue') || undefined,
            followUpOn: fd.get('followUpOn'), outcomeOn: fd.get('outcomeOn') ?? '', notes: fd.get('notes') });
          if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
          toast.success(t('referrals.updated'));
          setOpen(false);
          router.refresh();
        })}>
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rf-status">{t('referrals.status')}</Label>
            <select id="rf-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="min-h-11 rounded-lg border border-input bg-card px-3">
              {REFERRAL_STATUSES.map((s) => <option key={s} value={s}>{t(`referralStatuses.${s}`)}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="rf-ref">{t('referrals.applicationRef')}</Label><Input id="rf-ref" name="applicationRef" defaultValue={r.applicationRef ?? ''} /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="rf-val">{t('referrals.benefitValue')}</Label><Input id="rf-val" name="benefitValue" inputMode="decimal" defaultValue={r.benefitValue ?? ''} /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="rf-fu">{t('referrals.followUp')}</Label><Input id="rf-fu" name="followUpOn" type="date" defaultValue={r.followUpOn ?? ''} /></div>
            {needsOutcome && <div className="flex flex-col gap-1.5"><Label htmlFor="rf-out">{t('referrals.outcomeOn')}</Label><Input id="rf-out" name="outcomeOn" type="date" max={today} defaultValue={r.outcomeOn ?? today} required /></div>}
          </div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="rf-notes">{t('referrals.notes')}</Label><Textarea id="rf-notes" name="notes" defaultValue={r.notes ?? ''} maxLength={2000} /></div>
          <DialogFooter><Button type="submit" disabled={pending}>{t('referrals.save')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
