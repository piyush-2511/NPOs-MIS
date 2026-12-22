import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { Card } from '@/components/ui/card';
import { openPages } from '@/config/modules';
import { dashboardNumbers } from '@/features/dashboard/queries';
import { openTiles, tileHref } from '@/features/dashboard/tiles';
import { yearStartMonth } from '@/features/donor-reports/queries';
import { PeriodPicker } from '@/features/program-dashboards/components/PeriodPicker';
import { periodRange, readPeriodName } from '@/features/program-dashboards/period';
import { requireUser } from '@/lib/auth/user';
import { getPermissions } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { getActiveOrg } from '@/lib/org/active-org';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('home.dash'))('title') };
}

/** The work of a period in every module the person has. Each number leads to the list or report it comes from. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  await requireUser('/dashboard');
  const me = await getActiveOrg();
  if (!me) redirect('/setup-org');
  const org = me.organization.id;
  const [sp, permissions, month] = await Promise.all([searchParams, getPermissions(org), yearStartMonth(org)]);
  const open = openPages(permissions);
  const groups = openTiles(open);
  const period = readPeriodName(sp.period, 'month');
  const { from, to } = periodRange(period, todayIST(), sp.from, sp.to, month);
  const locale = (await getLocale()) as Locale;
  const [n, t, tm, tc] = await Promise.all([dashboardNumbers(org, from, to, open), getTranslations('home.dash'), getTranslations('common.nav'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} title={t('title')} intro={t('intro')} />
      {groups.length ? <PeriodPicker period={period} from={from} to={to} /> : <Card className="text-muted-foreground">{t('nothing')}</Card>}
      {groups.map((g) => (
        <section key={g.module} aria-labelledby={`dash-${g.module}`} className="flex flex-col gap-2.5">
          <h2 id={`dash-${g.module}`} className="text-lg font-bold">{tm(`${g.module}.title`)}</h2>
          <KpiCards items={g.tiles.map((x) => ({ label: t(`tiles.${x.key}`), value: x.money ? rupees(n.money[x.key] ?? 0, locale) : formatNumber(n.counts[x.key] ?? 0, locale), href: tileHref(x, from, to) }))} />
        </section>
      ))}
    </>
  );
}
