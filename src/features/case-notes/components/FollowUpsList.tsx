'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarCheckIcon } from 'lucide-react';
import { EmptyState } from '@/components/patterns/EmptyState';
import { formatDate } from '@/lib/i18n/format';
import type { FollowUp } from '../queries';

/** One list of what is due: note follow-ups, referral follow-ups and scheduled services, overdue first. */
export function FollowUpsList({ items, today }: { items: FollowUp[]; today: string }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  if (!items.length) return <EmptyState icon={CalendarCheckIcon} title={t('followUps.emptyTitle')} body={t('followUps.emptyBody')} />;
  return (
    <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
      {items.map((f) => (
        <li key={`${f.source}-${f.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
          <span className={`w-28 ${f.date < today ? 'font-semibold text-warn-fg' : 'text-muted-foreground'}`}>{f.date < today ? t('followUps.overdue', { date: formatDate(f.date, lc) }) : formatDate(f.date, lc)}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">{t(`followUps.sources.${f.source}`)}</span>
          {f.person ? <Link href={`/program/beneficiaries/${f.person.id}`} className="font-medium">{f.person.name}</Link> : null}
          <span className="flex-1 truncate text-muted-foreground">{f.title}</span>
        </li>
      ))}
    </ul>
  );
}
