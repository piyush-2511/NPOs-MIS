'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PaperclipIcon, Undo2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, TextAreaField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { undoPaymentAction } from '../actions';
import type { ClaimBill } from '../queries';

/** The bills of a claim that was sent. A payment that was recorded by mistake can be taken back here. */
export function ClaimBills({ claimId, bills, canUndo }: { claimId: string; bills: ClaimBill[]; canUndo: boolean }) {
  const t = useTranslations('finance.claims');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save, clear } = useSave();
  const [undo, setUndo] = useState<ClaimBill | null>(null);
  const journey = (b: ClaimBill) => [b.travel_from && t('fromTo', { from: b.travel_from, to: b.travel_to ?? '' }), b.travelMode, b.distance_km && t('km', { n: b.distance_km })].filter(Boolean).join(', ');
  const paid = (b: ClaimBill) => b.paid_on && (
    <span className="flex flex-col"><span>{t('paidOn', { date: formatDate(b.paid_on, locale) })}</span><span className="text-xs text-muted-foreground">{[b.source, b.reference].filter(Boolean).join(', ')}</span></span>
  );
  const columns: Column<ClaimBill>[] = [
    { key: 'category', label: t('category'), cell: (b) => <span className="flex flex-col items-start gap-1">{b.category}{b.note && <span className="rounded bg-bad-bg px-2 py-1 text-xs text-bad-fg">{b.note}</span>}</span>, locked: true },
    { key: 'date', label: t('billDate'), cell: (b) => <span className="whitespace-nowrap">{formatDate(b.bill_date, locale)}</span> },
    { key: 'paid_to', label: t('paidTo'), cell: (b) => b.paid_to },
    { key: 'journey', label: t('journey'), cell: (b) => journey(b) || '—' },
    { key: 'bill', label: t('bill'), cell: (b) => (b.file_id ? <a href={`/api/files/${b.file_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap"><PaperclipIcon className="size-4" aria-hidden /> {t('openBill')}</a> : t('noBill')) },
    { key: 'amount', label: t('amount'), cell: (b) => rupees(b.amount, locale), align: 'right', locked: true },
    { key: 'paid', label: t('payment'), cell: (b) => paid(b) ?? '—' },
    ...(canUndo && bills.some((b) => b.paid_on) ? [{
      key: 'actions', label: t('undo'), cell: (b: ClaimBill) => b.paid_on && (
        <Button variant="ghost" size="sm" onClick={() => { clear(); setUndo(b); }} aria-label={t('undoNamed', { name: b.paid_to })}><Undo2Icon aria-hidden /> {t('undo')}</Button>
      ),
    }] : []),
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={bills} rowKey={(b) => b.id} total={bills.length} page={1} pageSize={bills.length || 1} paged={false}
        mobileTitle={(b) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{b.category}</span><span className="font-mono">{rupees(b.amount, locale)}</span></span>}
        mobileSubtitle={(b) => b.note}
      />
      {undo && (
        <FormDialog
          title={t('undoTitle')} intro={t('undoIntro')} onClose={() => setUndo(null)} error={error} pending={pending} submitLabel={t('undo')}
          onSubmit={(v) => save(() => undoPaymentAction({ claim: claimId, bill: undo.id, reason: v.reason }), () => { toast.success(t('undone')); setUndo(null); })}
        >
          <TextAreaField name="reason" label={t('reason')} required rows={3} maxLength={300} error={fields.reason} />
        </FormDialog>
      )}
    </>
  );
}
