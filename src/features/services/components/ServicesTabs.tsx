'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';

const TABS = [
  ['all', '/program/services'],
  ['scheduled', '/program/services/scheduled'],
  ['availed', '/program/services/availed'],
  ['sessions', '/program/services/sessions'],
  ['providers', '/program/services/providers'],
] as const;

/** Services sub-pages: All › Scheduled, Availed, Sessions, Providers (with counts). */
export function ServicesTabs({ counts }: { counts: { scheduled: number; availed: number; cancelled: number; sessions: number } }) {
  const t = useTranslations('program');
  const path = usePathname();
  const n: Partial<Record<(typeof TABS)[number][0], number>> = { scheduled: counts.scheduled, availed: counts.availed, sessions: counts.sessions };
  return (
    <nav aria-label={t('services.tabsLabel')} className="flex flex-wrap gap-2">
      {TABS.map(([k, href]) => (
        <Link
          key={k}
          href={href}
          aria-current={path === href ? 'page' : undefined}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm no-underline',
            path === href ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground',
          )}
        >
          {t(`services.tabs.${k}`)}
          {n[k] !== undefined && <span className="font-mono text-xs opacity-80">{n[k]}</span>}
        </Link>
      ))}
    </nav>
  );
}
