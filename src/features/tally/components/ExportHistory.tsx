'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LockOpenIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { CheckField, FormDialog, TextAreaField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { tallyFileAction, unlockExportAction } from '../actions';
import type { TallyExport } from '../queries';

export function ExportHistory({ rows }: { rows: TallyExport[] }) {
  const t = useTranslations('finance.tally');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save, clear } = useSave();
  const [open, setOpen] = useState<TallyExport | null>(null);
  const [utf16, setUtf16] = useState(false);
  const file = (x: TallyExport, name: 'ledgers' | 'vouchers') => <DownloadButton size="sm" variant="outline" label={t(`files.${name}`)} make={() => tallyFileAction({ id: x.id, file: name, utf16 })} />;
  const columns: Column<TallyExport>[] = [
    { key: 'made', label: t('madeOn'), cell: (x) => <span className="flex flex-col"><span className="whitespace-nowrap">{formatDate(x.created_at, locale)}</span><span className="text-xs text-muted-foreground">{x.by}</span></span>, locked: true },
    { key: 'from', label: t('from'), cell: (x) => formatDate(x.from_date, locale) },
    { key: 'to', label: t('to'), cell: (x) => formatDate(x.to_date, locale) },
    { key: 'entries', label: t('entries'), cell: (x) => x.entry_count, align: 'right' },
    { key: 'amount', label: t('amount'), cell: (x) => rupees(sumMoney([x.income, x.expense]), locale), align: 'right' },
    {
      key: 'actions', label: tc('actions'), cell: (x) => x.unlocked_at ? (
        <span className="flex flex-col items-start gap-1"><Badge tone="neutral">{t('unlocked')}</Badge><span className="text-xs text-muted-foreground">{t('unlockedBy', { name: x.unlockedBy ?? '—', date: formatDate(x.unlocked_at, locale), reason: x.unlock_reason ?? '' })}</span></span>
      ) : (
        <div className="flex flex-wrap gap-2">
          {file(x, 'ledgers')}{file(x, 'vouchers')}
          <Button variant="ghost" size="sm" onClick={() => { clear(); setOpen(x); }}><LockOpenIcon aria-hidden /> {t('unlock')}</Button>
        </div>
      ),
    },
  ];
  return (
    <>
      {rows.some((x) => !x.unlocked_at) && (
        <div className="mb-3 flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{t('howTo')}</p>
          <CheckField label={t('utf16')} hint={t('utf16Hint')} checked={utf16} onCheckedChange={(v) => setUtf16(v === true)} />
        </div>
      )}
      <DataTable
        columns={columns} rows={rows} rowKey={(x) => x.id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false} mobileTitle={(x) => formatDate(x.created_at, locale)}
        empty={<p className="text-sm text-muted-foreground">{t('noExports')}</p>}
      />
      {open && (
        <FormDialog
          title={t('unlockTitle')} intro={t('unlockHelp', { n: open.entry_count })} onClose={() => setOpen(null)} error={error} pending={pending} submitLabel={t('unlock')}
          onSubmit={(v) => save(() => unlockExportAction({ id: open.id, reason: v.reason }), (n) => { toast.success(t('unlockedDone', { n })); setOpen(null); })}
        >
          <TextAreaField name="reason" label={t('reason')} required rows={3} maxLength={300} error={fields.reason} />
        </FormDialog>
      )}
    </>
  );
}
