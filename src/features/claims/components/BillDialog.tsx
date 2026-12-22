'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { BillField } from '@/components/patterns/BillField';
import type { StoredFile } from '@/components/patterns/FileField';
import { FormDialog, FormGrid, SelectField, TextField } from '@/components/patterns/Form';
import { activeOptions } from '@/lib/forms/options';
import type { ClaimChoices } from '../queries';
import { billProblem, billSchema, type BillValues } from '../schema';

export type BillDraft = BillValues & { key: string; fileName: string | null; note: string | null };
type Props = { bill?: BillDraft; choices: ClaimChoices; today: string; billAbove: string; onClose: () => void; onSave: (b: BillDraft) => void };

export function BillDialog({ bill, choices, today, billAbove, onClose, onSave }: Props) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const [category, setCategory] = useState(bill?.category_id ?? '');
  const [file, setFile] = useState<StoredFile | null>(bill?.file_id ? { id: bill.file_id, name: bill.fileName ?? t('billAttached') } : null);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const travel = !!choices.categories.find((c) => c.id === category)?.travel;

  function submit(v: Record<string, FormDataEntryValue>) {
    const res = billSchema.safeParse({ ...v, file_id: file?.id });
    if (!res.success) return setFields(Object.fromEntries(res.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()));
    const problem = billProblem(res.data, { travel, billAbove: choices.billAbove });
    if (problem) return setFields(problem);
    onSave({ ...res.data, key: bill?.key ?? crypto.randomUUID(), fileName: file?.name ?? null, note: null });
  }
  return (
    <FormDialog title={bill ? t('editBill') : t('addBill')} onClose={onClose} onSubmit={submit} pending={busy} submitLabel={bill ? tc('submit') : t('addBill')}>
      {bill?.note && <p className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{bill.note}</p>}
      <FormGrid narrow>
        <SelectField name="category_id" label={t('category')} required value={category} onChange={(e) => setCategory(e.target.value)} options={activeOptions(choices.categories, (c) => c.name)} empty={tc('choose')} error={fields.category_id} />
        <TextField name="amount" inputMode="decimal" label={t('amountRs')} required defaultValue={bill?.amount} error={fields.amount} />
        <TextField name="bill_date" type="date" label={t('billDate')} required max={today} defaultValue={bill?.bill_date ?? today} error={fields.bill_date} />
        <TextField name="paid_to" label={t('paidTo')} required maxLength={160} defaultValue={bill?.paid_to} error={fields.paid_to} />
        {travel && (
          <>
            <TextField name="travel_from" label={t('from')} required maxLength={120} defaultValue={bill?.travel_from ?? ''} error={fields.travel_from} />
            <TextField name="travel_to" label={t('to')} required maxLength={120} defaultValue={bill?.travel_to ?? ''} error={fields.travel_to} />
            <SelectField name="travel_mode_id" label={t('travelMode')} options={activeOptions(choices.travelModes, (m) => m.label)} empty={tc('choose')} defaultValue={bill?.travel_mode_id ?? ''} error={fields.travel_mode_id} />
            <TextField name="distance_km" inputMode="decimal" label={t('distance')} defaultValue={bill?.distance_km ?? ''} error={fields.distance_km} />
          </>
        )}
      </FormGrid>
      <BillField label={t('bill')} hint={t('billHint', { amount: billAbove })} value={file} onChange={setFile} onBusy={setBusy} error={fields.file_id} />
    </FormDialog>
  );
}
