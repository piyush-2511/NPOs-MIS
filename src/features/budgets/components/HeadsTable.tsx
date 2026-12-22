'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/patterns/ConfirmDialog';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave, type SelectOption } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { removeHeadAction, saveHeadAction } from '../actions';
import type { Head } from '../queries';

export function HeadsTable({ programId, heads, sanctioned, categories, canEdit }: { programId: string; heads: Head[]; sanctioned: number; categories: SelectOption[]; canEdit: boolean }) {
  const t = useTranslations('finance.budgets');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save, clear } = useSave();
  const quick = useQuickSave();
  const [open, setOpen] = useState<Partial<Head> | null>(null);
  const show = (h: Partial<Head>) => { clear(); setOpen(h); };
  const free = categories.filter((c) => !heads.some((h) => h.head_id && h.category_id === c.value));
  const state = (h: Head) => <Badge tone={h.spent <= h.budget ? 'ok' : 'bad'}>{t(`states.${h.spent <= h.budget ? 'within' : h.head_id ? 'over' : 'none'}`)}</Badge>;
  const columns: Column<Head>[] = [
    { key: 'head', label: t('head'), cell: (h) => h.category, locked: true },
    { key: 'budget', label: t('budget'), cell: (h) => rupees(h.budget, locale), align: 'right' },
    { key: 'spent', label: t('spent'), cell: (h) => rupees(h.spent, locale), align: 'right' },
    { key: 'remaining', label: t('remaining'), cell: (h) => rupees(h.budget - h.spent, locale), align: 'right' },
    { key: 'status', label: t('status'), cell: state, locked: true },
    ...(canEdit ? [{
      key: 'actions', label: tc('actions'), cell: (h: Head) => h.head_id ? (
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => show(h)} aria-label={tc('editNamed', { name: h.category })}><PencilIcon aria-hidden /> {tc('edit')}</Button>
          <ConfirmDialog
            trigger={<Button variant="ghost" size="sm" aria-label={t('removeNamed', { name: h.category })}><XIcon aria-hidden /> {t('remove')}</Button>}
            title={t('removeTitle', { name: h.category })} description={t('removeHelp')} confirmLabel={t('remove')} cancelLabel={tc('cancel')} destructive
            onConfirm={() => quick.run(() => removeHeadAction({ id: h.head_id }), () => toast.success(t('removed')))}
          />
        </div>
      ) : <Button variant="ghost" size="sm" onClick={() => show({ category_id: h.category_id, category: h.category })}><PlusIcon aria-hidden /> {t('setBudget')}</Button>,
    }] : []),
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={heads} rowKey={(h) => h.category_id} total={heads.length} page={1} pageSize={heads.length || 1} paged={false}
        mobileTitle={(h) => <span className="flex flex-wrap items-center gap-2">{h.category} {state(h)}</span>} empty={<p className="py-3 text-sm text-muted-foreground">{t('noHeads')}</p>}
        toolbar={canEdit && free.length > 0 && <Button size="sm" onClick={() => show({})}><PlusIcon aria-hidden /> {t('addHead')}</Button>}
      />
      <p className="mt-3 text-sm text-muted-foreground">{t('headsAddUp', { sum: rupees(sumMoney(heads.map((h) => h.budget)), locale), sanctioned: rupees(sanctioned, locale) })}</p>
      {open && (
        <FormDialog
          title={open.head_id ? t('editHead') : t('addHead')} onClose={() => setOpen(null)} error={error} pending={pending} submitLabel={tc('submit')}
          onSubmit={(v) => save(() => saveHeadAction({ id: open.head_id ?? undefined, program_id: programId, category_id: open.category_id ?? v.category_id, amount: v.amount }), () => { toast.success(t('headSaved')); setOpen(null); })}
        >
          <FormGrid narrow>
            <SelectField
              name="category_id" label={t('head')} required disabled={!!open.category_id} empty={tc('choose')} defaultValue={open.category_id ?? ''} error={fields.category_id}
              options={open.category_id ? [{ value: open.category_id, label: open.category ?? '' }] : free}
            />
            <TextField name="amount" inputMode="decimal" label={t('amountRs')} required defaultValue={open.head_id ? open.budget : ''} error={fields.amount} />
          </FormGrid>
        </FormDialog>
      )}
    </>
  );
}
