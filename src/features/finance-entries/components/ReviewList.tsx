'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { EyeIcon, PaperclipIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { useQuickSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { reviewEntriesAction } from '../actions';
import type { ReviewRow } from '../queries';
import { Checks } from './parts';
import { ReviewButtons } from './ReviewButtons';

export function ReviewList({ rows }: { rows: ReviewRow[] }) {
  const t = useTranslations('finance.entries');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const quick = useQuickSave();
  const columns: Column<ReviewRow>[] = [
    { key: 'date', label: t('date'), cell: (e) => <span className="whitespace-nowrap">{formatDate(e.entry_date, locale)}</span>, locked: true },
    { key: 'kind', label: t('type'), cell: (e) => t(`kinds.${e.kind}`) },
    { key: 'category', label: t('category'), cell: (e) => e.category?.label },
    { key: 'party', label: t('party'), cell: (e) => e.party, locked: true },
    { key: 'amount', label: t('amount'), cell: (e) => rupees(e.amount, locale), align: 'right', locked: true },
    { key: 'bill', label: t('voucher'), cell: (e) => (e.file_id ? <a href={`/api/files/${e.file_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><PaperclipIcon className="size-4" aria-hidden /> {t('openBill')}</a> : '—') },
    { key: 'checks', label: t('checksTitle'), cell: (e) => <Checks checks={e.checks} /> },
    {
      key: 'actions', label: tc('actions'), cell: (e) => (
        <div className="flex flex-wrap gap-1 xl:flex-nowrap">
          <Button asChild variant="ghost" size="sm"><Link href={`/finance/entries/${e.id}`} className="no-underline" aria-label={t('viewNamed', { name: e.party })}><EyeIcon aria-hidden /> {t('open')}</Link></Button>
          <ReviewButtons entry={e} size="sm" />
        </div>
      ),
    },
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(e) => e.id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false} selectable rowLabel={(e) => `${e.party}, ${rupees(e.amount, locale)}`}
      mobileTitle={(e) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{e.party}</span><span className="font-mono">{rupees(e.amount, locale)}</span></span>}
      mobileSubtitle={(e) => formatDate(e.entry_date, locale)}
      empty={<p className="rounded-lg bg-card p-6 text-center text-muted-foreground shadow-sm">{t('nothingToReview')}</p>}
      bulkActions={(selected, clear) => (
        <Button
          size="sm" disabled={quick.pending}
          onClick={() => quick.run(() => reviewEntriesAction({ ids: selected.map((e) => e.id), total: sumMoney(selected.map((e) => e.amount)), approve: true }), (n) => { toast.success(t('approved', { n })); clear(); })}
        >
          {t('approveSelected', { amount: rupees(sumMoney(selected.map((e) => e.amount)), locale) })}
        </Button>
      )}
    />
  );
}
