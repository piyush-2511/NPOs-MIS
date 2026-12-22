'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { EyeIcon, PencilIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { exportEntriesAction } from '../actions';
import type { EntryRow } from '../queries';
import { EntryStatus } from './parts';

type Props = { rows: EntryRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; canAdd: boolean };

export function EntriesList({ canAdd, ...table }: Props) {
  const t = useTranslations('finance.entries');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const sp = useSearchParams();
  const columns: Column<EntryRow>[] = [
    { key: 'entry_date', label: t('date'), cell: (e) => <Link href={`/finance/entries/${e.id}`} className="whitespace-nowrap">{formatDate(e.entry_date, locale)}</Link>, sortable: true, locked: true },
    { key: 'kind', label: t('type'), cell: (e) => t(`kinds.${e.kind}`) },
    { key: 'category', label: t('category'), cell: (e) => e.category?.label },
    { key: 'party', label: t('party'), cell: (e) => e.party, sortable: true },
    { key: 'program', label: t('program'), cell: (e) => e.program?.name ?? '—' },
    { key: 'source', label: t('account'), cell: (e) => e.source?.label },
    { key: 'amount', label: t('amount'), cell: (e) => rupees(e.amount, locale), sortable: true, align: 'right', locked: true },
    { key: 'status', label: t('status'), cell: (e) => <EntryStatus status={e.status} />, locked: true },
    {
      key: 'actions', label: tc('actions'), cell: (e) => (
        <div className="flex gap-1">
          <Button asChild variant="ghost" size="sm"><Link href={`/finance/entries/${e.id}`} className="no-underline" aria-label={t('viewNamed', { name: e.party })}><EyeIcon aria-hidden /> {t('view')}</Link></Button>
          {canAdd && e.origin === 'typed' && e.status !== 'exported' && (
            <Button asChild variant="ghost" size="sm"><Link href={`/finance/entries/${e.id}/edit`} className="no-underline" aria-label={tc('editNamed', { name: e.party })}><PencilIcon aria-hidden /> {tc('edit')}</Link></Button>
          )}
        </div>
      ),
    },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(e) => e.id} viewKey="finance-entries"
      mobileTitle={(e) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{e.party}</span><span className="font-mono">{e.kind === 'income' ? '+' : '−'}{rupees(e.amount, locale)}</span></span>}
      mobileSubtitle={(e) => <span className="flex flex-wrap items-center gap-2">{formatDate(e.entry_date, locale)} <EntryStatus status={e.status} /></span>}
      toolbar={<DownloadButton label={t('toExcel')} make={() => exportEntriesAction({ search: sp.toString() })} />}
    />
  );
}
