'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PaperclipIcon, PencilIcon, PlusIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Form, FormError, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { rupees, sumMoney } from '@/lib/finance/money';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { submitClaimAction } from '../actions';
import type { ClaimChoices } from '../queries';
import { MAX_BILLS } from '../schema';
import { BillDialog, type BillDraft } from './BillDialog';

type Claim = { id: string; number: string; purpose: string; program_id: string | null; remarks: string | null; bills: BillDraft[] };

/** A new claim, or one that was sent back. Bills are kept here until the whole claim is sent. */
export function ClaimForm({ claim, choices, today, billAbove }: { claim?: Claim; choices: ClaimChoices; today: string; billAbove: string }) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [bills, setBills] = useState<BillDraft[]>(claim?.bills ?? []);
  const [open, setOpen] = useState<BillDraft | 'new' | null>(null);
  const category = (b: BillDraft) => choices.categories.find((c) => c.id === b.category_id)?.name;
  const keep = (b: BillDraft) => { setBills(bills.some((x) => x.key === b.key) ? bills.map((x) => (x.key === b.key ? b : x)) : [...bills, b]); setOpen(null); };
  const columns: Column<BillDraft>[] = [
    { key: 'category', label: t('category'), cell: (b) => <span className="flex flex-col gap-1">{category(b)}{b.note && <span className="rounded bg-bad-bg px-2 py-1 text-xs text-bad-fg">{b.note}</span>}</span>, locked: true },
    { key: 'date', label: t('billDate'), cell: (b) => <span className="whitespace-nowrap">{formatDate(b.bill_date, locale)}</span> },
    { key: 'paid_to', label: t('paidTo'), cell: (b) => b.paid_to },
    { key: 'journey', label: t('journey'), cell: (b) => (b.travel_from ? t('fromTo', { from: b.travel_from, to: b.travel_to ?? '' }) : '—') },
    { key: 'bill', label: t('bill'), cell: (b) => (b.file_id ? <a href={`/api/files/${b.file_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><PaperclipIcon className="size-4" aria-hidden /> {t('openBill')}</a> : '—') },
    { key: 'amount', label: t('amount'), cell: (b) => rupees(b.amount, locale), align: 'right', locked: true },
    {
      key: 'actions', label: tc('actions'), cell: (b) => (
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(b)} aria-label={tc('editNamed', { name: b.paid_to })}><PencilIcon aria-hidden /> {tc('edit')}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setBills(bills.filter((x) => x.key !== b.key))} aria-label={t('removeNamed', { name: b.paid_to })}><XIcon aria-hidden /> {t('remove')}</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      <Card>
        <CardBar>
          {t('billCount', { n: bills.length, max: MAX_BILLS })}
          <Button type="button" size="sm" variant="quiet" disabled={bills.length >= MAX_BILLS} onClick={() => setOpen('new')}><PlusIcon aria-hidden /> {t('addBill')}</Button>
        </CardBar>
        <DataTable
          columns={columns} rows={bills} rowKey={(b) => b.key} total={bills.length} page={1} pageSize={MAX_BILLS} paged={false}
          mobileTitle={(b) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{category(b)}</span><span className="font-mono">{rupees(b.amount, locale)}</span></span>}
          mobileSubtitle={(b) => b.note ?? b.paid_to}
          empty={<p className="py-4 text-center text-muted-foreground">{t('noBills')}</p>}
        />
        {bills.length > 0 && <p className="mt-3 text-right font-semibold">{t('totalIs', { amount: rupees(sumMoney(bills.map((b) => b.amount)), locale) })}</p>}
        <FormError code={fields.bills} />
      </Card>
      <Card>
        <CardBar>{claim ? claim.number : t('claim')}</CardBar>
        <Form
          error={error}
          onSubmit={(v) => save(
            () => submitClaimAction({ ...v, id: claim?.id, bills: bills.map((b) => ({ ...b, key: undefined, fileName: undefined, note: undefined })) }),
            (id) => { toast.success(t('sent')); router.push(`/claims/${id}`); },
          )}
        >
          <FormGrid>
            <TextField name="purpose" label={t('purpose')} required maxLength={200} hint={t('purposeHint')} defaultValue={claim?.purpose} error={fields.purpose} />
            <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (p) => p.name, claim?.program_id)} empty={t('noProgram')} defaultValue={claim?.program_id ?? ''} error={fields.program_id} />
            <TextAreaField name="remarks" label={t('remarks')} rows={3} maxLength={1000} defaultValue={claim?.remarks ?? ''} error={fields.remarks} wide />
          </FormGrid>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? tc('saving') : claim ? t('sendAgain') : t('submitClaim')}</Button>
          </div>
        </Form>
      </Card>
      {open && <BillDialog bill={open === 'new' ? undefined : open} choices={choices} today={today} billAbove={billAbove} onClose={() => setOpen(null)} onSave={keep} />}
    </>
  );
}
