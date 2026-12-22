'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { saveSourceAction } from '../actions';
import type { PaymentSource } from '../queries';
import { VOUCHER_TYPES } from '../schema';

export function SourcesList({ rows }: { rows: PaymentSource[] }) {
  const t = useTranslations('finance.setup');
  const tc = useTranslations('admin');
  const [open, setOpen] = useState<PaymentSource | 'new' | null>(null);
  const { pending, error, fields, save, clear } = useSave();
  const editing = open === 'new' ? null : open;
  const show = (c: PaymentSource | 'new') => { clear(); setOpen(c); };
  const state = (c: PaymentSource) => <Badge tone={c.active ? 'ok' : 'neutral'}>{c.active ? t('active') : t('hidden')}</Badge>;
  const columns: Column<PaymentSource>[] = [
    { key: 'label', label: t('source'), cell: (c) => <span className="font-medium">{c.label}</span>, locked: true },
    { key: 'ledger', label: t('ledger'), cell: (c) => c.tally_ledger },
    { key: 'group', label: t('group'), cell: (c) => c.tally_group },
    { key: 'voucher', label: t('voucherType'), cell: (c) => t(`vouchers.${c.voucher_type}`) },
    { key: 'status', label: tc('status'), cell: state, locked: true },
    { key: 'actions', label: tc('actions'), cell: (c) => <Button variant="ghost" size="sm" onClick={() => show(c)} aria-label={tc('editNamed', { name: c.label })}><PencilIcon aria-hidden /> {tc('edit')}</Button> },
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={rows} rowKey={(c) => c.id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false}
        mobileTitle={(c) => <span className="flex flex-wrap items-center gap-2">{c.label} {state(c)}</span>}
        toolbar={<Button onClick={() => show('new')}><PlusIcon aria-hidden /> {t('addSource')}</Button>}
      />
      {open && (
        <FormDialog
          title={editing ? t('editSource') : t('addSource')} onClose={() => setOpen(null)} error={error} pending={pending} submitLabel={tc('submit')}
          onSubmit={(v) => save(() => saveSourceAction({ ...v, id: editing?.id }), () => { toast.success(tc('saved', { name: String(v.label) })); setOpen(null); })}
        >
          <FormGrid narrow>
            <TextField name="label" label={t('label')} required maxLength={80} defaultValue={editing?.label} error={fields.label} />
            <SelectField name="voucher_type" label={t('voucherType')} required hint={t('voucherHint')} options={VOUCHER_TYPES.map((k) => ({ value: k, label: t(`vouchers.${k}`) }))} defaultValue={editing?.voucher_type ?? 'payment_receipt'} error={fields.voucher_type} />
            <TextField name="tally_ledger" label={t('ledger')} required maxLength={120} hint={t('ledgerHint')} defaultValue={editing?.tally_ledger} error={fields.tally_ledger} />
            <TextField name="tally_group" label={t('group')} required maxLength={120} defaultValue={editing?.tally_group ?? 'Bank Accounts'} error={fields.tally_group} />
            <SelectField name="active" label={tc('status')} options={[{ value: 'active', label: t('active') }, { value: 'hidden', label: t('hidden') }]} defaultValue={editing && !editing.active ? 'hidden' : 'active'} />
          </FormGrid>
        </FormDialog>
      )}
    </>
  );
}
