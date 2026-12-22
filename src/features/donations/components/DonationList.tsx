'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { setDonationStatusAction } from '../actions';
import type { DonationChoices, DonationRow } from '../queries';

export const statusTone = (s?: ListValue) => (s?.behaviour === 'received' ? 'ok' : s?.behaviour === 'waiting' ? 'warn' : 'bad') as 'ok' | 'warn' | 'bad';

type Props = {
  rows: DonationRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: DonationChoices; today: string; can: { add: boolean; status: boolean };
};

export function DonationList({ choices, today, can, ...table }: Props) {
  const t = useTranslations('fund.donation');
  const locale = useLocale() as Locale;
  const [picked, setPicked] = useState<{ rows: DonationRow[]; clear: () => void } | null>(null);
  const { lists } = choices;
  const status = (id: string) => lists.donation_status.find((s) => s.id === id);
  const badge = (d: DonationRow) => <Badge tone={statusTone(status(d.status_id))}>{status(d.status_id)?.label}</Badge>;
  const receipt = (d: DonationRow) => d.receipts.find((r) => !r.cancelled_at)?.number;
  const columns: Column<DonationRow>[] = [
    { key: 'donated_on', label: t('date'), cell: (d) => <Link href={`/fundraising/donations/${d.id}`} className="whitespace-nowrap font-medium">{formatDate(d.donated_on, locale)}</Link>, sortable: true, locked: true },
    { key: 'donor', label: t('donor'), cell: (d) => <Link href={`/fundraising/donors/${d.donor_id}`}>{d.donor.name}</Link>, locked: true },
    { key: 'given', label: t('given'), cell: (d) => (d.currency === 'INR' ? '' : `${d.currency} ${formatNumber(Number(d.amount), locale)}`), align: 'right' },
    { key: 'amount_inr', label: t('amountRs'), cell: (d) => rupees(Number(d.amount_inr), locale), sortable: true, align: 'right', locked: true },
    { key: 'method', label: t('method_id'), cell: (d) => lists.payment_method.find((m) => m.id === d.method_id)?.label },
    { key: 'reference', label: t('reference'), cell: (d) => d.reference ?? '' },
    { key: 'plan', label: t('plan_id'), cell: (d) => lists.donation_plan.find((m) => m.id === d.plan_id)?.label },
    { key: 'receipt', label: t('receiptNo'), cell: (d) => receipt(d) ?? '' },
    { key: 'status', label: t('status_id'), cell: badge, locked: true },
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(d) => d.id} viewKey="donations" empty={t('none')} selectable={can.status}
        bulkActions={(rows, clear) => <Button size="sm" onClick={() => setPicked({ rows, clear })}>{t('changeStatus', { n: rows.length })}</Button>}
        mobileTitle={(d) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{d.donor.name}</span><span className="font-mono">{rupees(Number(d.amount_inr), locale)}</span></span>}
        mobileSubtitle={(d) => <span className="flex flex-wrap items-center gap-2">{formatDate(d.donated_on, locale)} {badge(d)}</span>}
        toolbar={can.add && <Button asChild><Link href="/fundraising/donations/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
      />
      {picked && <StatusDialog ids={picked.rows.map((r) => r.id)} statuses={lists.donation_status} hasReceipt={picked.rows.some((r) => receipt(r))} today={today} onClose={() => setPicked(null)} onDone={picked.clear} />}
    </>
  );
}

/** Changes the status of one or many donations. A failed payment needs a reason, and its receipt is cancelled. */
export function StatusDialog({ ids, statuses, current, hasReceipt, today, onClose, onDone }: {
  ids: string[]; statuses: ListValue[]; current?: string; hasReceipt: boolean; today: string; onClose: () => void; onDone?: () => void;
}) {
  const t = useTranslations('fund.donation');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [status, setStatus] = useState('');
  const to = statuses.find((s) => s.id === status)?.behaviour;
  const loses = !!to && to !== 'received' && hasReceipt;
  return (
    <FormDialog
      title={t('changeStatus', { n: ids.length })} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => setDonationStatusAction({ ids, ...v }), (n) => { toast.success(t('statusChanged', { n })); onDone?.(); onClose(); })}
    >
      <FormGrid narrow>
        <SelectField name="status_id" label={t('status_id')} required options={statuses.filter((s) => s.active && s.id !== current).map((s) => ({ value: s.id, label: s.label }))} empty={tc('choose')} value={status} onChange={(e) => setStatus(e.target.value)} error={fields.status_id} />
        <TextField name="on" type="date" label={t('changedOn')} required max={today} defaultValue={today} error={fields.on} />
        <TextAreaField name="reason" label={t('reason')} required={to === 'failed' || loses} rows={2} maxLength={500} error={fields.reason} wide />
      </FormGrid>
      {loses && <p className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('cancelsReceipt')}</p>}
    </FormDialog>
  );
}

export function StatusButton(props: Omit<Parameters<typeof StatusDialog>[0], 'onClose' | 'onDone'>) {
  const t = useTranslations('fund.donation');
  const [open, setOpen] = useState(false);
  return <><Button variant="quiet" onClick={() => setOpen(true)}>{t('changeStatusOne')}</Button>{open && <StatusDialog {...props} onClose={() => setOpen(false)} />}</>;
}
