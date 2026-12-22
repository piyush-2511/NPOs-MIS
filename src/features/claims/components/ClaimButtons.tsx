'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { FormDialog, SelectField, TextAreaField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { approveClaimAction, claimPdfAction, returnClaimAction } from '../actions';

type Claim = {
  id: string; number: string; total: number; person_id: string; can: { approve: boolean; sendBack: boolean; pay: boolean; fix: boolean };
  bills: { id: string; category: string; amount: number; position: number }[];
};

export function ClaimButtons({ claim }: { claim: Claim }) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [back, setBack] = useState(false);
  const quick = useQuickSave();
  const { pending, error, fields, save, clear } = useSave();
  return (
    <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
      <DownloadButton label={t('claimForm')} make={() => claimPdfAction({ id: claim.id })} />
      {claim.can.sendBack && <Button variant="destructive" onClick={() => { clear(); setBack(true); }}>{t('sendBack')}</Button>}
      {claim.can.approve && (
        <Button disabled={quick.pending} onClick={() => quick.run(() => approveClaimAction({ id: claim.id, total: claim.total }), (next) => toast.success(t(next === 'approval' ? 'approvedNext' : 'approvedPay')))}>
          {t('approveAmount', { amount: rupees(claim.total, locale) })}
        </Button>
      )}
      {claim.can.pay && <Button asChild><Link href={`/finance/claims/pay/${claim.person_id}`} className="no-underline">{t('pay')}</Link></Button>}
      {claim.can.fix && <Button asChild><Link href={`/claims/${claim.id}/edit`} className="no-underline">{t('fix')}</Link></Button>}
      {back && (
        <FormDialog
          title={t('sendBackTitle', { number: claim.number })} intro={t('sendBackIntro')} onClose={() => setBack(false)} error={error} pending={pending} submitLabel={t('sendBack')}
          onSubmit={(v) => save(() => returnClaimAction({ ...v, claim: claim.id }), () => { toast.success(t('sentBack')); setBack(false); })}
        >
          <SelectField
            name="bill" label={t('whichBill')} required error={fields.bill} empty={claim.bills.length > 1 ? tc('choose') : undefined}
            options={claim.bills.map((b) => ({ value: b.id, label: `${b.position}. ${b.category}, ${rupees(b.amount, locale)}` }))}
          />
          <TextAreaField name="note" label={t('whatToFix')} required rows={3} maxLength={500} error={fields.note} />
        </FormDialog>
      )}
    </div>
  );
}
