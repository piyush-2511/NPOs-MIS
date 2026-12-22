'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Form, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { DonorPicker, type ChosenDonor } from '@/features/donors/components/DonorPicker';
import { rupees } from '@/lib/finance/money';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { cancelInKindAction, saveInKindAction } from '../actions';
import type { InKind, InKindLists, InKindRow } from '../queries';

export function InKindList({ lists, canAdd, ...table }: { rows: InKindRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; lists: InKindLists; canAdd: boolean }) {
  const t = useTranslations('fund.goods');
  const locale = useLocale() as Locale;
  const what = (g: InKindRow) => `${lists.in_kind_item.find((x) => x.id === g.item_id)?.label ?? ''}, ${formatNumber(Number(g.quantity), locale)} ${lists.in_kind_unit.find((x) => x.id === g.unit_id)?.label ?? ''}`;
  const columns: Column<InKindRow>[] = [
    { key: 'donated_on', label: t('date'), cell: (g) => <Link href={`/fundraising/in-kind/${g.id}`} className="whitespace-nowrap font-medium">{formatDate(g.donated_on, locale)}</Link>, sortable: true, locked: true },
    { key: 'donor', label: t('donor'), cell: (g) => <Link href={`/fundraising/donors/${g.donor_id}`}>{g.donor.name}</Link>, locked: true },
    { key: 'item', label: t('items'), cell: what },
    { key: 'phone', label: t('phone'), cell: (g) => g.donor.phone ?? '' },
    { key: 'receipt', label: t('receiptNo'), cell: (g) => (g.cancelled_at ? <Badge tone="bad">{t('cancelled')}</Badge> : (g.receipts.find((r) => !r.cancelled_at)?.number ?? '')) },
    { key: 'value_inr', label: t('value'), cell: (g) => rupees(Number(g.value_inr), locale), align: 'right', sortable: true },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(g) => g.id} viewKey="in-kind" empty={t('none')} mobileTitle={(g) => g.donor.name} mobileSubtitle={(g) => `${formatDate(g.donated_on, locale)} · ${what(g)}`}
      toolbar={canAdd && <Button asChild><Link href="/fundraising/in-kind/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}

export function InKindForm({ gift, donor, lists, today }: { gift?: InKind; donor?: ChosenDonor | null; lists: InKindLists; today: string }) {
  const t = useTranslations('fund.goods');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{gift ? t('edit') : t('add')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveInKindAction({ ...v, donor_id: v.donor_id ?? '', id: gift?.id }), (id) => { toast.success(tc('savedShort')); router.push(`/fundraising/in-kind/${id}`); })}>
        <FormGrid>
          <DonorPicker label={t('donor')} required fixed={gift?.donor ? { id: gift.donor.id, name: `${gift.donor.name} (${gift.donor.file_no})` } : donor} error={fields.donor_id} />
          <TextField name="donated_on" type="date" label={t('date')} required max={today} defaultValue={gift?.donated_on ?? today} error={fields.donated_on} />
          <SelectField name="item_id" label={t('item')} required options={activeOptions(lists.in_kind_item, (x) => x.label, gift?.item_id)} empty={tc('choose')} defaultValue={gift?.item_id ?? ''} error={fields.item_id} />
          <TextField name="quantity" inputMode="decimal" label={t('quantity')} required defaultValue={gift ? String(gift.quantity) : ''} error={fields.quantity} />
          <SelectField name="unit_id" label={t('unit')} required options={activeOptions(lists.in_kind_unit, (x) => x.label, gift?.unit_id)} empty={tc('choose')} defaultValue={gift?.unit_id ?? ''} error={fields.unit_id} />
          <TextField name="value_inr" inputMode="decimal" label={t('value')} required hint={t('valueHint')} defaultValue={gift ? String(gift.value_inr) : ''} error={fields.value_inr} />
          <TextField name="description" label={t('description')} maxLength={500} defaultValue={gift?.description ?? ''} error={fields.description} />
          <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={2000} defaultValue={gift?.remarks ?? ''} error={fields.remarks} wide />
        </FormGrid>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}

export function CancelGift({ id }: { id: string }) {
  const t = useTranslations('fund.goods');
  const [open, setOpen] = useState(false);
  const { pending, error, fields, save } = useSave();
  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>{t('cancelGift')}</Button>
      {open && (
        <FormDialog title={t('cancelGift')} intro={t('cancelIntro')} onClose={() => setOpen(false)} pending={pending} error={error} submitLabel={t('cancelGift')}
          onSubmit={(v) => save(() => cancelInKindAction({ id, reason: String(v.reason ?? '') }), () => { toast.success(t('cancelDone')); setOpen(false); })}>
          <TextAreaField name="reason" label={t('reason')} required rows={2} maxLength={500} error={fields.reason} />
        </FormDialog>
      )}
    </>
  );
}
