'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { IndianRupeeIcon, PencilIcon, PlusIcon, Undo2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { CheckField, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import { yearLabel } from '@/lib/finance/year';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { exportMembersAction, recordFeeAction, saveMemberAction, undoFeeAction } from '../actions';
import type { MemberRow } from '../queries';

type Account = { id: string; name: string };
type Props = { rows: MemberRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; types: ListValue[]; accounts: Account[]; canEdit: boolean; canFee: boolean; today: string };

export function MemberList({ types, accounts, canEdit, canFee, today, ...table }: Props) {
  const t = useTranslations('gov.am');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const sp = useSearchParams();
  const [chosen, setChosen] = useState<string>();
  const [edit, setEdit] = useState<MemberRow | 'new' | null>(null);
  const [pay, setPay] = useState<MemberRow | null>(null);
  const { pending, run } = useQuickSave();
  const open = table.rows.find((m) => m.id === chosen) ?? table.rows[0];
  const type = (m: MemberRow) => types.find((x) => x.id === m.type_id);
  const feeBadge = (m: MemberRow) => <Badge tone={m.fee_status === 'paid' ? 'ok' : m.fee_status === 'due' ? 'warn' : 'neutral'}>{t(`fees.${m.fee_status}`)}</Badge>;
  const columns: Column<MemberRow>[] = [
    { key: 'number', label: t('number'), cell: (m) => m.number, sortable: true }, { key: 'name', label: t('name'), cell: (m) => <span className="font-medium">{m.name}</span>, sortable: true, locked: true }, { key: 'type', label: t('type'), cell: (m) => type(m)?.label ?? '' },
    { key: 'phone', label: t('phone'), cell: (m) => m.phone ?? '' }, { key: 'joined_on', label: t('joined'), cell: (m) => formatDate(m.joined_on, locale), sortable: true }, { key: 'fee', label: t('feeStatus'), cell: feeBadge },
    { key: 'active', label: tc('status'), cell: (m) => <Badge tone={m.active ? 'ok' : 'neutral'}>{m.active ? tc('active') : tc('inactive')}</Badge> },
  ];
  return (
    <>
      <ListWithPanel panel={open && (
        <SidePanel label={t('chosen')} title={open.name} actions={(canEdit || canFee) && (
          <div className="grid w-full grid-cols-2 gap-2">
            {canEdit && <Button variant="quiet" onClick={() => setEdit(open)}><PencilIcon aria-hidden /> {t('edit')}</Button>}
            {canFee && open.fee_status === 'due' && <Button onClick={() => setPay(open)}><IndianRupeeIcon aria-hidden /> {t('record')}</Button>}
            {canFee && open.payment_id && <Button variant="quiet" disabled={pending} onClick={() => window.confirm(t('undoAsk', { name: open.name })) && run(() => undoFeeAction({ id: open.payment_id! }), () => toast.success(t('undone')))}><Undo2Icon aria-hidden /> {t('undo')}</Button>}
          </div>
        )}>
          <Details items={[[t('number'), open.number], [t('type'), type(open)?.label], [t('email'), open.email], [t('phone'), open.phone], [t('joined'), formatDate(open.joined_on, locale)], [t('governing'), open.governing_body ? t('yes') : t('no')], [t('fee'), open.fee > 0 ? rupees(Number(open.fee), locale) : t('noFee')],
            [type(open)?.behaviour === 'once' ? t('feeOnce') : t('feeOf', { year: yearLabel(open.year_start) }), feeBadge(open)], [t('paidOn'), open.paid_on && `${formatDate(open.paid_on, locale)}, ${rupees(Number(open.paid_amount), locale)}`], [t('remarks'), open.remarks]]} />
        </SidePanel>
      )}>
        <DataTable {...table} columns={columns} rowKey={(m) => m.id} viewKey="association-members" onRowClick={(m) => setChosen(m.id)} rowLabel={(m) => tc('showNamed', { name: m.name })} activeKey={open?.id}
          mobileTitle={(m) => <span className="flex flex-wrap items-center gap-2">{m.name} {feeBadge(m)}</span>} mobileSubtitle={(m) => `${m.number} · ${type(m)?.label ?? ''}`} empty={t('none')}
          toolbar={<><DownloadButton label={t('excel')} make={() => exportMembersAction({ query: sp.toString() })} />{canEdit && <Button onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</>} />
      </ListWithPanel>
      {edit && <MemberDialog row={edit === 'new' ? undefined : edit} types={types} today={today} onClose={() => setEdit(null)} />}
      {pay && <FeeDialog row={pay} accounts={accounts} today={today} onClose={() => setPay(null)} />}
    </>
  );
}

function MemberDialog({ row, types, today, onClose }: { row?: MemberRow; types: ListValue[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.am');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [typeId, setTypeId] = useState(row?.type_id ?? types.find((x) => x.active)?.id ?? '');
  const kind = types.find((x) => x.id === typeId)?.behaviour;
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.name }) : t('add')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveMemberAction({ fee: '', ...v, id: row?.id }), (number) => { toast.success(t('savedAs', { name: String(v.name), number })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="name" label={t('name')} required maxLength={120} defaultValue={row?.name} error={fields.name} />
        <TextField name="joined_on" type="date" label={t('joined')} required max={today} defaultValue={row?.joined_on ?? today} error={fields.joined_on} />
        <TextField name="email" type="email" label={t('email')} defaultValue={row?.email ?? ''} error={fields.email} />
        <TextField name="phone" type="tel" label={t('phone')} defaultValue={row?.phone ?? ''} error={fields.phone} />
        <SelectField name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.label, row?.type_id)} value={typeId} onChange={(e) => setTypeId(e.target.value)} error={fields.type_id} />
        {kind !== 'free' && <TextField name="fee" label={kind === 'once' ? t('feeOnce') : t('feeYear')} inputMode="decimal" defaultValue={row ? String(row.fee) : ''} error={fields.fee} />}
        <TextAreaField name="remarks" label={t('remarks')} wide rows={2} maxLength={1000} defaultValue={row?.remarks ?? ''} error={fields.remarks} />
      </FormGrid>
      <CheckField name="governing_body" label={t('governing')} defaultChecked={row?.governing_body} />
      <CheckField name="active" label={t('active')} hint={t('activeHint')} defaultChecked={row?.active ?? true} />
    </FormDialog>
  );
}

function FeeDialog({ row, accounts, today, onClose }: { row: MemberRow; accounts: Account[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.am');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const year = Number(row.year_start.slice(0, 4));
  const years = [year, year - 1, year - 2].map((y) => `${y}${row.year_start.slice(4)}`);
  return (
    <FormDialog title={t('recordOf', { name: row.name })} intro={accounts.length ? t('recordIntro') : t('recordNoFinance')} onClose={onClose} pending={pending} error={error} submitLabel={t('record')}
      onSubmit={(v) => save(() => recordFeeAction({ ...v, member_id: row.id }), () => { toast.success(t('recorded')); onClose(); })}>
      <FormGrid narrow>
        <SelectField name="year_start" label={t('year')} required options={years.map((y) => ({ value: y, label: yearLabel(y) }))} defaultValue={row.year_start} error={fields.year_start} />
        <TextField name="amount" label={t('amount')} required inputMode="decimal" defaultValue={String(row.fee)} error={fields.amount} />
        <TextField name="paid_on" type="date" label={t('paidOn')} required max={today} defaultValue={today} error={fields.paid_on} />
        {accounts.length > 0 && <SelectField name="source_id" label={t('account')} required empty={tc('choose')} options={accounts.map((a) => ({ value: a.id, label: a.name }))} defaultValue={accounts[0]!.id} error={fields.source_id} />}
        <TextField name="reference" label={t('reference')} maxLength={60} error={fields.reference} />
      </FormGrid>
    </FormDialog>
  );
}
