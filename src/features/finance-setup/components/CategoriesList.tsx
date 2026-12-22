'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, FormDialog, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { saveCategoryAction } from '../actions';
import type { Category } from '../queries';
import { KINDS } from '../schema';

const GROUPS = { expense: 'Indirect Expenses', income: 'Indirect Incomes' };

export function CategoriesList({ rows }: { rows: Category[] }) {
  const t = useTranslations('finance.setup');
  const tc = useTranslations('admin');
  const [open, setOpen] = useState<Category | 'new' | null>(null);
  const [kind, setKind] = useState<string>('expense');
  const { pending, error, fields, save, clear } = useSave();
  const editing = open === 'new' ? null : open;
  const show = (c: Category | 'new') => { clear(); setKind(c === 'new' ? 'expense' : c.kind); setOpen(c); };
  const state = (c: Category) => <Badge tone={c.active ? 'ok' : 'neutral'}>{c.active ? t('active') : t('hidden')}</Badge>;
  const columns: Column<Category>[] = [
    { key: 'label', label: t('category'), cell: (c) => <span className="font-medium">{c.label}</span>, locked: true },
    { key: 'kind', label: t('kind'), cell: (c) => t(`kinds.${c.kind}`) },
    { key: 'ledger', label: t('ledger'), cell: (c) => c.tally_ledger },
    { key: 'group', label: t('group'), cell: (c) => c.tally_group },
    { key: 'travel', label: t('travel'), cell: (c) => (c.travel ? t('yes') : '—') },
    { key: 'status', label: tc('status'), cell: state, locked: true },
    { key: 'actions', label: tc('actions'), cell: (c) => <Button variant="ghost" size="sm" onClick={() => show(c)} aria-label={tc('editNamed', { name: c.label })}><PencilIcon aria-hidden /> {tc('edit')}</Button> },
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={rows} rowKey={(c) => c.id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false}
        mobileTitle={(c) => <span className="flex flex-wrap items-center gap-2">{c.label} {state(c)}</span>}
        toolbar={<Button onClick={() => show('new')}><PlusIcon aria-hidden /> {t('addCategory')}</Button>}
      />
      {open && (
        <FormDialog
          title={editing ? t('editCategory') : t('addCategory')} onClose={() => setOpen(null)} error={error} pending={pending} submitLabel={tc('submit')}
          onSubmit={(v) => save(() => saveCategoryAction({ ...v, kind, id: editing?.id }), () => { toast.success(tc('saved', { name: String(v.label) })); setOpen(null); })}
        >
          <FormGrid narrow>
            <TextField name="label" label={t('label')} required maxLength={80} defaultValue={editing?.label} error={fields.label} />
            <SelectField
              name="kind" label={t('kind')} required disabled={!!editing} value={kind} onChange={(e) => setKind(e.target.value)} error={fields.kind}
              options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))}
            />
            <TextField name="tally_ledger" label={t('ledger')} required maxLength={120} hint={t('ledgerHint')} defaultValue={editing?.tally_ledger} error={fields.tally_ledger} />
            <TextField key={kind} name="tally_group" label={t('group')} required maxLength={120} defaultValue={editing?.tally_group ?? GROUPS[kind as keyof typeof GROUPS]} error={fields.tally_group} />
            <SelectField name="active" label={tc('status')} options={[{ value: 'active', label: t('active') }, { value: 'hidden', label: t('hidden') }]} defaultValue={editing && !editing.active ? 'hidden' : 'active'} />
            {kind === 'expense' && <CheckField name="travel" label={t('travelClaim')} hint={t('travelHint')} defaultChecked={editing?.travel} />}
          </FormGrid>
        </FormDialog>
      )}
    </>
  );
}
