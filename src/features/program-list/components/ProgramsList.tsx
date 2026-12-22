'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { EyeIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ProgramChoices, ProgramRow } from '../queries';

type Props = { rows: ProgramRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: ProgramChoices; canEdit: boolean };

export function ProgramsList({ choices, canEdit, ...table }: Props) {
  const t = useTranslations('finance.programs');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const status = (p: ProgramRow) => choices.statuses.find((s) => s.id === p.status_id);
  const badge = (p: ProgramRow) => <Badge tone={status(p)?.behaviour === 'closed' ? 'neutral' : 'ok'}>{status(p)?.label}</Badge>;
  const columns: Column<ProgramRow>[] = [
    { key: 'name', label: t('program'), cell: (p) => <Link href={`/program/programs/${p.id}`} className="font-medium">{p.name}</Link>, sortable: true, locked: true },
    { key: 'theme', label: t('theme'), cell: (p) => choices.themes.find((x) => x.id === p.theme_id)?.label },
    { key: 'funder', label: t('funder'), cell: (p) => p.funder ?? '—' },
    { key: 'branch', label: t('branch'), cell: (p) => choices.branches.find((x) => x.id === p.branch_id)?.name },
    { key: 'starts_on', label: t('start'), cell: (p) => formatDate(p.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('end'), cell: (p) => (p.ends_on ? formatDate(p.ends_on, locale) : '—'), sortable: true },
    { key: 'status', label: t('status'), cell: badge, locked: true },
    {
      key: 'actions', label: tc('actions'), cell: (p) => (
        <div className="flex gap-1">
          <Button asChild variant="ghost" size="sm"><Link href={`/program/programs/${p.id}`} className="no-underline" aria-label={t('openNamed', { name: p.name })}><EyeIcon aria-hidden /> {t('open')}</Link></Button>
          {canEdit && <Button asChild variant="ghost" size="sm"><Link href={`/program/programs/${p.id}/edit`} className="no-underline" aria-label={tc('editNamed', { name: p.name })}><PencilIcon aria-hidden /> {tc('edit')}</Link></Button>}
        </div>
      ),
    },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(p) => p.id} viewKey="programs"
      mobileTitle={(p) => <span className="flex flex-wrap items-center gap-2">{p.name} {badge(p)}</span>}
      toolbar={canEdit && <Button asChild><Link href="/program/programs/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}
