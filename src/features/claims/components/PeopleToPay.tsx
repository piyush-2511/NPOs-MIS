'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { PersonToPay } from '../queries';

export function PeopleToPay({ rows, canPay }: { rows: PersonToPay[]; canPay: boolean }) {
  const t = useTranslations('finance.claims');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const columns: Column<PersonToPay>[] = [
    { key: 'name', label: t('person'), cell: (p) => p.name, locked: true },
    { key: 'claims', label: t('claims'), cell: (p) => p.claims, align: 'right' },
    { key: 'oldest', label: t('oldestBill'), cell: (p) => formatDate(p.oldest_bill, locale) },
    { key: 'amount', label: t('amount'), cell: (p) => rupees(p.amount, locale), align: 'right' },
    ...(canPay ? [{ key: 'actions', label: tc('actions'), cell: (p: PersonToPay) => <Button asChild size="sm"><Link href={`/finance/claims/pay/${p.person_id}`} className="no-underline" aria-label={t('payNamed', { name: p.name })}>{t('pay')}</Link></Button> }] : []),
  ];
  return (
    <DataTable
      columns={columns} rows={rows} rowKey={(p) => p.person_id} total={rows.length} page={1} pageSize={rows.length || 1} paged={false} mobileTitle={(p) => p.name}
      empty={<p className="text-sm text-muted-foreground">{t('nobodyToPay')}</p>}
    />
  );
}
