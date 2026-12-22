'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { MapPinIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { changeLocationAction } from '../actions';

/** Move a person to another village; the old address stays in the location history. */
export function ChangeLocationDialog({
  beneficiaryId,
  currentPath,
  today,
  trigger,
}: {
  beneficiaryId: string;
  currentPath: string | null;
  today: string;
  trigger?: React.ReactNode;
}) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline">
            <MapPinIcon aria-hidden /> {t('location.change')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('location.title')}</DialogTitle>
          <DialogDescription>{t('location.current', { path: currentPath ?? '—' })}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              if (!place) return void setError('placeRequired');
              const res = await changeLocationAction({ beneficiaryId, placeId: place.id, address: fd.get('address'), fromDate: fd.get('fromDate'), reason: fd.get('reason') });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('location.saved'));
              setOpen(false);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}
          <PlacePicker id="loc-place" label={t('location.newPlace')} value={place} onChange={setPlace} required />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="loc-address">{t('beneficiaries.address')}</Label>
            <Input id="loc-address" name="address" maxLength={300} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="loc-from">{t('location.from')}</Label>
              <Input id="loc-from" name="fromDate" type="date" max={today} defaultValue={today} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="loc-reason">{t('location.reason')}</Label>
              <Input id="loc-reason" name="reason" maxLength={200} />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || !place}>
              {t('location.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
