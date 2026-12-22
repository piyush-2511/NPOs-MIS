'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { BillField } from '@/components/patterns/BillField';
import type { StoredFile } from '@/components/patterns/FileField';
import { Form, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { saveEntryAction } from '../actions';
import type { EntryChoices, EntryDetail } from '../queries';

type Props = { kind: 'expense' | 'income'; entry?: EntryDetail; choices: EntryChoices; today: string; billAbove: string };

export function EntryForm({ kind, entry, choices, today, billAbove }: Props) {
  const t = useTranslations('finance.entries');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const [bill, setBill] = useState<StoredFile | null>(entry?.file_id ? { id: entry.file_id, name: t('billAttached') } : null);
  // "Save and add another" keeps the date and the account, because bills are often entered in a pile.
  const [round, setRound] = useState(0);
  const [kept, setKept] = useState({ date: entry?.entry_date ?? today, source: entry?.source_id ?? '' });
  const categories = activeOptions(choices.categories.filter((c) => c.kind === kind), (c) => c.name, entry?.category_id);
  const title = entry ? t(`edit.${kind}`) : t(`record.${kind}`);
  return (
    <Card>
      <CardBar>{title}</CardBar>
      <Form
        key={round} error={error}
        onSubmit={(v, fd) => {
          const again = fd.get('again') === '1';
          save(() => saveEntryAction({ ...v, id: entry?.id, kind, file_id: bill?.id }), (id) => {
            toast.success(t('savedForReview'));
            if (!again) return router.push(entry ? `/finance/entries/${id}` : '/finance/entries');
            setKept({ date: String(v.entry_date), source: String(v.source_id) });
            setBill(null);
            setRound(round + 1);
          });
        }}
      >
        {entry?.status === 'approved' && <p className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('reviewAgain')}</p>}
        {entry?.status === 'rejected' && entry.review_note && <p className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{entry.review_note}</p>}
        <FormGrid>
          <TextField name="entry_date" type="date" label={t('date')} required max={today} defaultValue={kept.date} error={fields.entry_date} />
          <SelectField name="category_id" label={t('category')} required options={categories} empty={tc('choose')} defaultValue={entry?.category_id ?? ''} error={fields.category_id} />
          <TextField name="amount" inputMode="decimal" label={t('amountRs')} required defaultValue={entry?.amount} error={fields.amount} />
          <SelectField name="source_id" label={t('account')} required hint={t(`accountHint.${kind}`)} options={activeOptions(choices.sources, (s) => s.name, entry?.source_id)} empty={tc('choose')} defaultValue={kept.source} error={fields.source_id} />
          <TextField name="party" label={t(`party_${kind}`)} required maxLength={160} defaultValue={entry?.party} error={fields.party} />
          <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (p) => p.name, entry?.program_id)} empty={t('noProgram')} defaultValue={entry?.program_id ?? ''} error={fields.program_id} />
          <BillField label={t('voucher')} hint={kind === 'expense' ? t('voucherHint', { amount: billAbove }) : t('voucherTypes')} value={bill} onChange={setBill} onBusy={setBusy} error={fields.file_id} />
          <TextAreaField name="narration" label={t('narration')} required rows={3} maxLength={600} hint={t('narrationHint')} defaultValue={entry?.narration} error={fields.narration} wide />
        </FormGrid>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          {!entry && <Button type="submit" variant="quiet" name="again" value="1" disabled={pending || busy}>{t('saveAnother')}</Button>}
          <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
