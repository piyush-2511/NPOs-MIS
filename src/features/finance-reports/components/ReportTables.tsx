'use client';

import { useLocale, useTranslations } from 'next-intl';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { ExportMenu } from '@/components/patterns/ExportMenu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatMonth } from '@/lib/i18n/format';
import { payoutStatementAction, reportFileAction } from '../actions';
import type { GroupRow, Payout } from '../queries';

type Options = { from: string; to: string; group: string; pending: boolean };
const money = 'text-right font-mono whitespace-nowrap';

export function ReportFiles({ what, options }: { what: 'groups' | 'months'; options: Options }) {
  return <ExportMenu onExport={(format) => reportFileAction({ ...options, what, format })} />;
}

export function GroupTable({ rows, group }: { rows: GroupRow[]; group: string }) {
  const t = useTranslations('finance.reports');
  const locale = useLocale() as Locale;
  if (!rows.length) return <p className="text-sm text-muted-foreground">{t('nothing')}</p>;
  const sum = (k: 'income' | 'expense') => rupees(sumMoney(rows.map((r) => r[k])), locale);
  return (
    <Table>
      <TableHeader><TableRow><TableHead>{t(`groups.${group}`)}</TableHead><TableHead className="text-right">{t('income')}</TableHead><TableHead className="text-right">{t('expense')}</TableHead><TableHead className="text-right">{t('entries')}</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}><TableCell>{r.label ?? t('noProgram')}</TableCell><TableCell className={money}>{rupees(r.income, locale)}</TableCell><TableCell className={money}>{rupees(r.expense, locale)}</TableCell><TableCell className={money}>{r.entries}</TableCell></TableRow>
        ))}
        <TableRow className="bg-secondary font-bold"><TableCell>{t('total')}</TableCell><TableCell className={money}>{sum('income')}</TableCell><TableCell className={money}>{sum('expense')}</TableCell><TableCell className={money}>{rows.reduce((n, r) => n + Number(r.entries), 0)}</TableCell></TableRow>
      </TableBody>
    </Table>
  );
}

export function MonthTable({ rows }: { rows: { month: string; income: number; expense: number }[] }) {
  const t = useTranslations('finance.reports');
  const locale = useLocale() as Locale;
  const row = (income: number, expense: number) => [income, expense, sumMoney([income, -expense])].map((n, i) => <TableCell key={i} className={money}>{rupees(n, locale)}</TableCell>);
  return (
    <Table>
      <TableHeader><TableRow><TableHead>{t('month')}</TableHead><TableHead className="text-right">{t('income')}</TableHead><TableHead className="text-right">{t('expense')}</TableHead><TableHead className="text-right">{t('net')}</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((r) => <TableRow key={r.month}><TableCell className="whitespace-nowrap">{formatMonth(r.month, locale)}</TableCell>{row(r.income, r.expense)}</TableRow>)}
        <TableRow className="bg-secondary font-bold"><TableCell>{t('total')}</TableCell>{row(sumMoney(rows.map((r) => r.income)), sumMoney(rows.map((r) => r.expense)))}</TableRow>
      </TableBody>
    </Table>
  );
}

export function PayoutTable({ rows, from, to }: { rows: Payout[]; from: string; to: string }) {
  const t = useTranslations('finance.reports');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  if (!rows.length) return <p className="text-sm text-muted-foreground">{t('noPayouts')}</p>;
  return (
    <Table>
      <TableHeader><TableRow><TableHead>{t('person')}</TableHead><TableHead className="text-right">{t('billsPaid')}</TableHead><TableHead className="text-right">{t('amount')}</TableHead><TableHead>{tc('actions')}</TableHead></TableRow></TableHeader>
      <TableBody>
        {rows.map((p) => (
          <TableRow key={p.person_id}>
            <TableCell>{p.name}</TableCell><TableCell className={money}>{p.bills}</TableCell><TableCell className={money}>{rupees(p.amount, locale)}</TableCell>
            <TableCell><DownloadButton size="sm" variant="ghost" label={t('statement')} make={() => payoutStatementAction({ from, to, person: p.person_id })} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
