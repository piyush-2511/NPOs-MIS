'use client';

import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import type { EntryChecks } from '../queries';

const TONES = { pending: 'warn', approved: 'ok', rejected: 'bad', exported: 'info' } as const;

export function EntryStatus({ status }: { status: string }) {
  const t = useTranslations('finance.entries.statuses');
  return <Badge tone={TONES[status as keyof typeof TONES]}>{t(status)}</Badge>;
}

export function Checks({ checks }: { checks: EntryChecks }) {
  const t = useTranslations('finance.entries.checks');
  const found = (['duplicate', 'no_bill', 'unusual'] as const).filter((k) => checks[k]);
  return (
    <span className="flex flex-wrap gap-1">
      {found.length ? found.map((k) => <Badge key={k} tone="warn">{t(k)}</Badge>) : <Badge tone="ok">{t('none')}</Badge>}
    </span>
  );
}
