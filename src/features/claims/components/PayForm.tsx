'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormError, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { payClaimBillsAction } from '../actions';
import type { BillToPay } from '../queries';

type Props = { name: string; bills: BillToPay[]; sources: { value: string; label: string }[]; today: string };

/** The money is paid outside the app. This only writes down that it was paid. */
export function PayForm({ name, bills, sources, today }: Props) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [off, setOff] = useState<string[]>([]);
  const chosen = bills.filter((b) => !off.includes(b.id));
  const total = sumMoney(chosen.map((b) => b.amount));
  return (
    <Card>
      <CardBar>{t('payTitle', { name })}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => save(() => payClaimBillsAction({ ...v, bills: chosen.map((b) => b.id), total }), (n) => { toast.success(t('paidDone', { n })); router.push('/finance/claims'); })}
      >
        <p className="text-sm text-muted-foreground">{t('payIntro')}</p>
        <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
          {bills.map((b) => (
            <li key={b.id} className="flex items-center gap-3 px-3 py-2">
              <Checkbox id={b.id} checked={!off.includes(b.id)} onCheckedChange={(on) => setOff(on === true ? off.filter((x) => x !== b.id) : [...off, b.id])} />
              <label htmlFor={b.id} className="flex min-h-9 flex-1 flex-col justify-center text-sm">
                <span className="font-medium">{b.claim.number}: {b.category?.label}</span>
                <span className="text-muted-foreground">{[b.paid_to, formatDate(b.bill_date, locale)].join(', ')}</span>
              </label>
              {b.file_id && <a href={`/api/files/${b.file_id}`} target="_blank" rel="noreferrer" className="text-sm">{t('openBill')}</a>}
              <span className="font-mono text-sm">{rupees(b.amount, locale)}</span>
            </li>
          ))}
        </ul>
        <FormError code={fields.bills} />
        <p className="text-right text-lg font-bold">{t('totalIs', { amount: rupees(total, locale) })}</p>
        <FormGrid>
          <SelectField name="source_id" label={t('paidFrom')} required options={sources} empty={tc('choose')} defaultValue="" error={fields.source_id} />
          <TextField name="paid_on" type="date" label={t('paymentDate')} required max={today} defaultValue={today} error={fields.paid_on} />
          <TextField name="reference" label={t('reference')} required maxLength={60} hint={t('referenceHint')} error={fields.reference} />
        </FormGrid>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending || !chosen.length}>{pending ? tc('saving') : t('markPaid')}</Button>
        </div>
      </Form>
    </Card>
  );
}
