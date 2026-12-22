import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarIcon } from 'lucide-react';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { Card } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import { PERIODS, type Period } from '../period';

/** The periods above a dashboard, and two dates when the person chooses their own. */
export function PeriodPicker({ period, from, to }: { period: Period; from: string; to: string }) {
  const t = useTranslations('work.dash');
  const locale = useLocale() as Locale;
  return (
    <>
      <Card className="flex flex-col gap-3">
        <nav aria-label={t('period')} className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">{t('period')}</span>
          {PERIODS.map((p) => (
            <Link key={p} href={p === 'custom' ? `?period=custom&from=${from}&to=${to}` : `?period=${p}`} aria-current={p === period ? 'page' : undefined}
              className={cn('rounded-full border border-border px-3 py-1 text-sm no-underline', p === period ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-secondary')}>
              {t(`periods.${p}`)}
            </Link>
          ))}
        </nav>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><CalendarIcon aria-hidden className="size-4" />{t('range', { from: formatDate(from, locale), to: formatDate(to, locale) })}</p>
      </Card>
      {period === 'custom' && <PeriodForm from={from} to={to} button={t('show')}><input type="hidden" name="period" value="custom" /></PeriodForm>}
    </>
  );
}
