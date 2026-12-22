'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CheckIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormDialog, TextAreaField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { reviewEntriesAction } from '../actions';

type Entry = { id: string; amount: number; party: string };

/** Approve or Reject for one entry. `after` is where to go next; without it the list refreshes. */
export function ReviewButtons({ entry, size, after }: { entry: Entry; size?: 'sm'; after?: string }) {
  const t = useTranslations('finance.entries');
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const quick = useQuickSave();
  const { pending, error, fields, save } = useSave();
  const one = { ids: [entry.id], total: entry.amount };
  const go = () => after && router.push(after);
  return (
    <>
      <Button size={size} variant={size ? 'ghost' : 'default'} disabled={quick.pending} aria-label={t('approveNamed', { name: entry.party })} onClick={() => quick.run(() => reviewEntriesAction({ ...one, approve: true }), () => { toast.success(t('approved', { n: 1 })); go(); })}>
        <CheckIcon aria-hidden /> {t('approve')}
      </Button>
      <Button size={size} variant={size ? 'ghost' : 'destructive'} aria-label={t('rejectNamed', { name: entry.party })} onClick={() => setRejecting(true)}><XIcon aria-hidden /> {t('reject')}</Button>
      {rejecting && (
        <FormDialog
          title={t('rejectTitle')} intro={t('rejectIntro')} onClose={() => setRejecting(false)} error={error} pending={pending} submitLabel={t('reject')}
          onSubmit={(v) => save(() => reviewEntriesAction({ ...one, approve: false, note: v.note }), () => { toast.success(t('rejected')); setRejecting(false); go(); })}
        >
          <TextAreaField name="note" label={t('note')} required rows={3} maxLength={500} error={fields.note} />
        </FormDialog>
      )}
    </>
  );
}
