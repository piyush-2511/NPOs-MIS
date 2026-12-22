import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { CalendarIcon, PlusIcon } from 'lucide-react';
import { KpiCards, type Kpi } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PERIODS, periodRange, type Period } from '@/features/program-dashboards/period';
import { overviewNumbers } from '@/features/program-dashboards/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.dash'))('title') };
}

/** The work done in a period, each number leading to the list it counts. */
export default async function ProgramDashboardPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  await requireUser('/program/overview');
  const me = await requirePermission('program.report.view');
  const sp = await searchParams;
  const period: Period = (PERIODS as readonly string[]).includes(sp.period ?? '') ? (sp.period as Period) : 'quarter';
  const { from, to } = periodRange(period, todayIST(), sp.from, sp.to);
  const locale = (await getLocale()) as Locale;
  const [n, canRegister, t, tc] = await Promise.all([overviewNumbers(me.organization.id, from, to), can('program.beneficiary.edit'), getTranslations('work.dash'), getTranslations('admin')]);
  const range = (key: string) => `f_${key}_from=${from}&f_${key}_to=${to}`;
  const tile = (key: string, href: string): Kpi => ({ label: t(`tiles.${key}`), value: formatNumber(n[key] ?? 0, locale), href });
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>
        {canRegister && <Button asChild><Link href="/program/beneficiaries/new" className="no-underline"><PlusIcon aria-hidden /> {t('register')}</Link></Button>}
      </PageHead>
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
      <KpiCards
        items={[
          tile('beneficiaries', `/program/beneficiaries?${range('registered')}`),
          tile('scheduled', `/program/services/scheduled?${range('on')}`),
          tile('availed', `/program/services/availed?${range('on')}`),
          tile('sessions', `/program/services/sessions?${range('on')}`),
          tile('assessments', `/program/assessments?${range('on')}`),
          tile('goal_sheets', `/program/goal-sheets?f_mine=0&${range('on')}`),
          tile('camps', `/program/camps?${range('on')}`),
          tile('external', `/program/external-programs?${range('on')}`),
          tile('batches', `/program/batches?${range('formed')}`),
          tile('placements', '/program/placement/opportunities'),
          tile('programs', '/program/programs'),
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {(['beneficiaries', 'services', 'reports'] as const).map((k) => (
          <Link key={k} href={k === 'reports' ? '/program/reports' : `/program/overview/${k}?from=${from}&to=${to}`} className="rounded-lg border border-border bg-card p-4 no-underline hover:bg-secondary">
            <p className="font-semibold text-foreground">{t(`more.${k}`)}</p>
            <p className="text-sm text-muted-foreground">{t(`more.${k}Note`)}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
