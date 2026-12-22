'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { EyeIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees, usedPercent } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import type { Money } from '../queries';

export type BudgetRow = { id: string; name: string; funder: string | null; budget: number } & Money;
type Props = { rows: BudgetRow[]; total: number; page: number; pageSize: number };

export function BudgetsList(table: Props) {
  const t = useTranslations('finance.budgets');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const used = (p: BudgetRow) => {
    const n = usedPercent(p.spent, p.budget);
    return p.spent > p.budget ? <Badge tone="bad">{t('states.over')}</Badge> : n === null ? '—' : <Badge tone={n >= 80 ? 'warn' : 'ok'}>{t('percent', { n })}</Badge>;
  };
  const columns: Column<BudgetRow>[] = [
    { key: 'name', label: t('program'), cell: (p) => <Link href={`/finance/budgets/${p.id}`} className="font-medium">{p.name}</Link>, locked: true },
    { key: 'funder', label: t('funder'), cell: (p) => p.funder ?? '—' },
    { key: 'budget', label: t('budget'), cell: (p) => rupees(p.budget, locale), align: 'right' },
    { key: 'spent', label: t('spent'), cell: (p) => rupees(p.spent, locale), align: 'right' },
    { key: 'remaining', label: t('remaining'), cell: (p) => rupees(p.budget - p.spent, locale), align: 'right' },
    { key: 'used', label: t('used'), cell: used, locked: true },
    { key: 'unpaid', label: t('unpaid'), cell: (p) => rupees(p.unpaid, locale), align: 'right' },
    { key: 'actions', label: tc('actions'), cell: (p) => <Button asChild variant="ghost" size="sm"><Link href={`/finance/budgets/${p.id}`} className="no-underline" aria-label={t('utilisationOf', { name: p.name })}><EyeIcon aria-hidden /> {t('open')}</Link></Button> },
  ];
  return <DataTable {...table} columns={columns} rowKey={(p) => p.id} mobileTitle={(p) => <span className="flex flex-wrap items-center gap-2">{p.name} {used(p)}</span>} />;
}
