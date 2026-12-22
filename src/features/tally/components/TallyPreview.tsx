'use client';

import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/patterns/ConfirmDialog';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { useQuickSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { createExportAction } from '../actions';
import type { PreviewRow } from '../queries';

type Props = { rows: PreviewRow[]; count: number; total: number; from: string; to: string; blocked: boolean };

export function TallyPreview({ rows, count, total, from, to, blocked }: Props) {
  const t = useTranslations('finance.tally');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const quick = useQuickSave();
  const columns: Column<PreviewRow>[] = [
    { key: 'date', label: t('date'), cell: (e) => <span className="whitespace-nowrap">{formatDate(e.date, locale)}</span>, locked: true },
    { key: 'type', label: t('voucherType'), cell: (e) => t(`types.${e.type}`) },
    { key: 'ledger', label: t('ledger'), cell: (e) => e.ledger, locked: true },
    { key: 'account', label: t('account'), cell: (e) => e.account },
    { key: 'amount', label: t('amount'), cell: (e) => rupees(e.amount, locale), align: 'right', locked: true },
  ];
  return (
    <div className="flex flex-col gap-3">
      <DataTable
        columns={columns} rows={rows} rowKey={(e) => e.id} total={count} page={1} pageSize={count || 1} paged={false} empty={<p className="rounded-lg bg-card p-6 text-center text-muted-foreground shadow-sm">{t('nothing')}</p>}
        mobileTitle={(e) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{e.ledger}</span><span className="font-mono">{rupees(e.amount, locale)}</span></span>} mobileSubtitle={(e) => formatDate(e.date, locale)}
      />
      {count > rows.length && <p className="text-sm text-muted-foreground">{t('firstShown', { shown: rows.length, total: count })}</p>}
      {count > 0 && (
        <div className="flex justify-end">
          <ConfirmDialog
            trigger={<Button disabled={blocked || quick.pending}>{quick.pending ? t('making') : t('generate')}</Button>}
            title={t('confirmTitle', { n: count })} description={t('confirmHelp')} confirmLabel={t('generate')} cancelLabel={tc('cancel')}
            onConfirm={() => quick.run(() => createExportAction({ from, to, count, total }), () => toast.success(t('made', { n: count })))}
          />
        </div>
      )}
    </div>
  );
}
