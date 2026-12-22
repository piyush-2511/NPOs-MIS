'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { utilisationFileAction } from '../actions';
import type { ProgramExpense } from '../queries';

export function UtilisationFiles({ programId }: { programId: string }) {
  const t = useTranslations('finance.budgets');
  return (
    <>
      <DownloadButton label={t('toPdf')} make={() => utilisationFileAction({ program: programId, format: 'pdf' })} />
      <DownloadButton label={t('toExcel')} make={() => utilisationFileAction({ program: programId, format: 'xlsx' })} />
    </>
  );
}

export function ProgramExpenses({ rows, all }: { rows: ProgramExpense[]; all: number }) {
  const t = useTranslations('finance.budgets');
  const locale = useLocale() as Locale;
  const columns: Column<ProgramExpense>[] = [
    { key: 'date', label: t('date'), cell: (e) => <Link href={`/finance/entries/${e.id}`} className="whitespace-nowrap">{formatDate(e.entry_date, locale)}</Link>, locked: true },
    { key: 'category', label: t('category'), cell: (e) => e.category?.label },
    { key: 'party', label: t('paidTo'), cell: (e) => e.party, locked: true },
    { key: 'narration', label: t('narration'), cell: (e) => e.narration },
    { key: 'amount', label: t('amount'), cell: (e) => rupees(e.amount, locale), align: 'right', locked: true },
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={rows} rowKey={(e) => e.id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false} empty={<p className="text-sm text-muted-foreground">{t('noExpenses')}</p>}
        mobileTitle={(e) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{e.party}</span><span className="font-mono">{rupees(e.amount, locale)}</span></span>} mobileSubtitle={(e) => formatDate(e.entry_date, locale)}
      />
      {all > rows.length && <p className="mt-2 text-sm text-muted-foreground">{t('lastShown', { shown: rows.length, total: all })}</p>}
    </>
  );
}
