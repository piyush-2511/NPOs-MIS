import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { CLAIM_STATUSES } from '../schema';

/** All, With supervisor, To approve … with how many claims are in each. */
export function StatusTabs({ counts, current }: { counts: Record<string, number>; current?: string }) {
  const t = useTranslations('finance.claims');
  const all = Object.values(counts).reduce((a, b) => a + b, 0);
  const tabs = [{ key: undefined as string | undefined, label: t('all'), n: all }, ...CLAIM_STATUSES.map((s) => ({ key: s as string | undefined, label: t(`statuses.${s}`), n: counts[s] ?? 0 }))];
  return (
    <nav aria-label={t('byStatus')} className="flex gap-1 overflow-x-auto rounded-lg bg-card p-1 shadow-sm">
      {tabs.map((x) => (
        <Link
          key={x.label} href={x.key ? `/finance/claims?f_status=${x.key}` : '/finance/claims'} aria-current={current === x.key ? 'page' : undefined}
          className={cn('flex min-h-10 items-center whitespace-nowrap rounded-md px-3 text-sm text-foreground no-underline hover:bg-secondary', current === x.key && 'bg-bar font-semibold text-white hover:bg-bar')}
        >
          {t('tab', { label: x.label, n: x.n })}
        </Link>
      ))}
    </nav>
  );
}
