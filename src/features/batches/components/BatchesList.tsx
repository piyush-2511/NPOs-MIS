'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { UsersRoundIcon } from 'lucide-react';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import type { BatchRow } from '../queries';

const TONE = { planned: 'idea', running: 'ok', completed: 'info', cancelled: 'neutral' } as const;

/** Batches as rows grouped by status: running first, then planned, then finished. */
export function BatchesList({ rows }: { rows: BatchRow[] }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  if (!rows.length) return <EmptyState icon={UsersRoundIcon} title={t('batches.emptyTitle')} body={t('batches.emptyBody')} />;
  const order = ['running', 'planned', 'completed', 'cancelled'] as const;
  return (
    <div className="flex flex-col gap-6">
      {order.map((st) => {
        const list = rows.filter((r) => r.status === st);
        if (!list.length) return null;
        return (
          <section key={st} aria-labelledby={`bt-${st}`}>
            <h2 id={`bt-${st}`} className="mb-2 text-sm font-semibold text-muted-foreground">{t(`batchStatuses.${st}`)}</h2>
            <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
              {list.map((b) => (
                <li key={b.id}>
                  <Link href={`/program/batches/${b.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm text-foreground no-underline hover:bg-secondary">
                    <span className="font-mono text-xs">{b.code}</span>
                    <span className="flex-1 font-semibold">{b.name}</span>
                    <span className="text-muted-foreground">{b.programName}</span>
                    <span className="text-muted-foreground">{formatDate(b.startDate, lc)}{b.endDate ? ` – ${formatDate(b.endDate, lc)}` : ''}</span>
                    <span className="font-mono">{b.capacity ? `${b.members}/${b.capacity}` : b.members}</span>
                    <StatusChip status={b.status} label={t(`batchStatuses.${b.status}`)} tone={TONE[b.status]} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
