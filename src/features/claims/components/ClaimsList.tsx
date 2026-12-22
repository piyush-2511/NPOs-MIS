'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { EyeIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ClaimRow } from '../queries';
import { ClaimStatus } from './ClaimStatus';

type Props = { rows: ClaimRow[]; total: number; page: number; pageSize: number; paged?: boolean; withPerson?: boolean; empty?: string };

export function ClaimsList({ withPerson, empty, ...table }: Props) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const columns: Column<ClaimRow>[] = [
    { key: 'number', label: t('claim'), cell: (c) => <Link href={`/claims/${c.id}`} className="whitespace-nowrap font-medium">{c.number}</Link>, locked: true },
    { key: 'date', label: t('date'), cell: (c) => <span className="whitespace-nowrap">{formatDate(c.submitted_on, locale)}</span>, locked: true },
    ...(withPerson ? [{ key: 'person', label: t('claimedBy'), cell: (c: ClaimRow) => c.person }] : []),
    { key: 'purpose', label: t('purpose'), cell: (c) => c.purpose },
    { key: 'bills', label: t('bills'), cell: (c) => c.bills, align: 'right' },
    { key: 'amount', label: t('amount'), cell: (c) => rupees(c.amount, locale), align: 'right', locked: true },
    { key: 'status', label: t('status'), cell: (c) => <ClaimStatus status={c.status} />, locked: true },
    { key: 'actions', label: tc('actions'), cell: (c) => <Button asChild variant="ghost" size="sm"><Link href={`/claims/${c.id}`} className="no-underline" aria-label={t('openNamed', { number: c.number })}><EyeIcon aria-hidden /> {t('open')}</Link></Button> },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(c) => c.id}
      empty={empty && <p className="rounded-lg bg-card p-6 text-center text-muted-foreground shadow-sm">{empty}</p>}
      mobileTitle={(c) => <span className="flex flex-wrap items-center justify-between gap-2"><span>{c.number}</span><span className="font-mono">{rupees(c.amount, locale)}</span></span>}
      mobileSubtitle={(c) => <span className="flex flex-wrap items-center gap-2">{formatDate(c.submitted_on, locale)} <ClaimStatus status={c.status} /></span>}
    />
  );
}
