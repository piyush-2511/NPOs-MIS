'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckField, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { DonorPicker, type ChosenDonor } from '@/features/donors/components/DonorPicker';
import { rupees } from '@/lib/finance/money';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { saveDonationAction } from '../actions';
import type { Donation, DonationChoices } from '../queries';
import { CURRENCIES } from '../schema';

const num = (s: string) => Number(s.replace(/[,\s₹]/g, ''));

export function DonationForm({ donation, donor, choices, today }: { donation?: Donation; donor?: ChosenDonor | null; choices: DonationChoices; today: string }) {
  const t = useTranslations('fund.donation');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const { lists } = choices;
  const [currency, setCurrency] = useState(donation?.currency ?? 'INR');
  const [amount, setAmount] = useState(donation ? String(donation.amount) : '');
  const [rate, setRate] = useState(donation ? String(donation.exchange_rate) : '');
  const [who, setWho] = useState<ChosenDonor | null>(donor ?? null);
  const foreign = lists.donor_tax_status.find((s) => s.id === who?.tax_status_id)?.behaviour === 'foreign';
  const inr = currency !== 'INR' && num(amount) > 0 && num(rate) > 0 ? Math.round(num(amount) * num(rate) * 100) / 100 : null;
  const list = (name: 'method_id' | 'plan_id' | 'purpose_id' | 'category_id' | 'source_id', from: keyof typeof lists, first = false) => (
    <SelectField name={name} label={t(name)} required={name !== 'purpose_id' && name !== 'source_id'} options={activeOptions(lists[from], (x) => x.label, donation?.[name])} empty={tc('choose')}
      defaultValue={donation ? (donation[name] ?? '') : first ? (lists[from].find((x) => x.active)?.id ?? '') : ''} error={fields[name]} />
  );
  return (
    <Card>
      <CardBar>{donation ? t('edit') : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => save(() => saveDonationAction({ ...v, donor_id: v.donor_id ?? '', id: donation?.id, exchange_rate: currency === 'INR' ? '1' : v.exchange_rate }), (id) => {
          toast.success(tc('savedShort'));
          router.push(`/fundraising/donations/${id}`);
        })}
      >
        <FormSection title={t('money')}>
          <FormGrid>
            <DonorPicker label={t('donor')} required fixed={donation?.donor ? { id: donation.donor.id, name: `${donation.donor.name} (${donation.donor.file_no})` } : donor} error={fields.donor_id} onChange={(x) => setWho(x[0] ?? null)} />
            <TextField name="donated_on" type="date" label={t('date')} required max={today} defaultValue={donation?.donated_on ?? today} error={fields.donated_on} />
            <SelectField name="currency" label={t('currency')} required options={CURRENCIES.map((c) => ({ value: c, label: c }))} value={currency} onChange={(e) => setCurrency(e.target.value)} error={fields.currency} />
            <TextField name="amount" inputMode="decimal" label={t('amount')} required value={amount} onChange={(e) => setAmount(e.target.value)} error={fields.amount} />
            {currency !== 'INR' && <TextField name="exchange_rate" inputMode="decimal" label={t('rate', { currency })} required value={rate} onChange={(e) => setRate(e.target.value)} hint={inr === null ? undefined : t('inRupees', { amount: rupees(inr, locale) })} error={fields.exchange_rate} />}
            {list('category_id', 'donation_category', true)}
            {!donation && (
              <SelectField name="status_id" label={t('status_id')} required options={activeOptions(lists.donation_status.filter((s) => s.behaviour !== 'failed'), (x) => x.label)} defaultValue={lists.donation_status.find((s) => s.active && s.behaviour === 'received')?.id} hint={t('statusHint')} error={fields.status_id} />
            )}
          </FormGrid>
          {foreign && <p className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('foreignNote')}</p>}
        </FormSection>
        <FormSection title={t('payment')}>
          <FormGrid>
            {list('method_id', 'payment_method')}
            <TextField name="reference" label={t('reference')} maxLength={80} defaultValue={donation?.reference ?? ''} error={fields.reference} />
            <TextField name="instrument_date" type="date" label={t('instrumentDate')} defaultValue={donation?.instrument_date ?? ''} error={fields.instrument_date} />
            <TextField name="bank_details" label={t('bank')} maxLength={200} defaultValue={donation?.bank_details ?? ''} error={fields.bank_details} />
            {choices.accounts.length > 0 && <SelectField name="account_id" label={t('account')} options={activeOptions(choices.accounts, (x) => x.name, donation?.account_id)} empty={t('usualAccount')} defaultValue={donation?.account_id ?? ''} hint={t('accountHint')} error={fields.account_id} />}
          </FormGrid>
        </FormSection>
        <FormSection title={t('use')}>
          <FormGrid>
            {list('plan_id', 'donation_plan', true)}
            {list('purpose_id', 'donation_purpose')}
            <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (x) => x.name, donation?.program_id)} empty={t('noProgram')} defaultValue={donation?.program_id ?? ''} error={fields.program_id} />
            {list('source_id', 'donor_source')}
            <CheckField name="tax_benefit" label={t('taxBenefit')} hint={t('taxBenefitHint')} defaultChecked={donation?.tax_benefit ?? true} />
            <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={2000} defaultValue={donation?.remarks ?? ''} error={fields.remarks} wide />
          </FormGrid>
        </FormSection>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
