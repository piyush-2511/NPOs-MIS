import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { GroupedBars } from '@/components/patterns/GroupedBars';
import { HBars } from '@/components/patterns/HBars';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { PlainTable } from '@/components/patterns/PlainTable';
import { donationSummary, yearStartMonth } from '@/features/donor-reports/queries';
import { donationChoices } from '@/features/donations/queries';
import { donorChoices } from '@/features/donors/queries';
import { ChartBox } from '@/features/program-dashboards/components/ChartBox';
import { monthsBetween } from '@/features/program-dashboards/period';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { rupees, sumMoney } from '@/lib/finance/money';
import { yearStart } from '@/lib/finance/year';
import type { Locale } from '@/lib/i18n/config';
import { formatMonth, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.summary'))('title') };
}

const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Money that was received in a period, by purpose, plan, place and so on. Waiting money is shown apart. */
export default async function DonationSummaryPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  await requireUser('/fundraising/summary');
  const me = await requirePermission('fundraising.report.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const [sp, month] = await Promise.all([searchParams, yearStartMonth(org)]);
  const today = todayIST();
  let from = isDate(sp.from) ? sp.from! : yearStart(today, month);
  let to = isDate(sp.to) ? sp.to! : today;
  if (from > to) [from, to] = [to, from];
  const [rows, { lists }, { form }, t, tc] = await Promise.all([donationSummary(org, from, to), donationChoices(org, locale), donorChoices(org, locale), getTranslations('fund.summary'), getTranslations('admin')]);
  const part = (p: string) => rows.filter((r) => r.part === p).sort((a, b) => b.amount - a.amount);
  const one = (p: string) => rows.find((r) => r.part === p);
  const money = (n: number) => rupees(n, locale);
  const received = part('method');
  const total = sumMoney(received.map((r) => r.amount));
  const name = (list: { id: string; label?: string; name?: string }[]) => (k: string | null) => { const x = list.find((i) => i.id === k); return x?.label ?? x?.name ?? t('notGiven'); };
  const bars = (p: string, label: (k: string | null) => string, param?: string) => {
    const own = part(p);
    const max = Math.max(1, ...own.map((r) => r.amount));
    if (!own.length) return <p className="text-sm text-muted-foreground">{t('empty')}</p>;
    return <HBars items={own.map((r) => ({ id: r.key ?? 'none', label: label(r.key), value: money(r.amount), note: t('gifts', { n: r.n }), percent: (r.amount / max) * 100, href: param && r.key ? `/fundraising/donations?f_${param}=${r.key}&f_on_from=${from}&f_on_to=${to}` : undefined }))} />;
  };
  const byMonth = new Map(part('month').map((r) => [r.key, r.amount]));
  const waiting = one('waiting');
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <PeriodForm from={from} to={to} button={t('show')} />
      <KpiCards items={[
        { label: t('received'), value: money(total), note: t('gifts', { n: received.reduce((s, r) => s + r.n, 0) }) }, { label: t('thisMonth'), value: money(sumMoney(received.map((r) => r.month_amount))) },
        { label: t('donors'), value: formatNumber(one('donors')?.n ?? 0, locale) }, { label: t('waiting'), value: money(waiting?.amount ?? 0), note: t('gifts', { n: waiting?.n ?? 0 }), tone: waiting?.n ? 'warn' : undefined },
      ]} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartBox title={t('byMonth')} wide>
          <GroupedBars title={t('byMonth')} series={[t('received')]} tableLabel={t('table')} emptyLabel={t('empty')} totalLabel={t('total')} locale={locale}
            groups={monthsBetween(from, to).map((m) => ({ label: `${formatMonth(`${m}-01`, locale, true)} ${m.slice(2, 4)}`, values: [byMonth.get(m) ?? 0] }))} />
        </ChartBox>
        <ChartBox title={t('byPurpose')}>
          <PlainTable caption={t('byPurpose')} empty={t('empty')} numbers={[1, 2, 3]} headers={[t('purpose'), t('inPeriod'), t('thisMonth'), t('number')]}
            rows={part('purpose').map((r) => ({ key: r.key ?? 'none', cells: [name(lists.donation_purpose)(r.key), money(r.amount), money(r.month_amount), r.n] }))} />
        </ChartBox>
        <ChartBox title={t('byPlan')}>{bars('plan', name(lists.donation_plan), 'plan_id')}</ChartBox>
        <ChartBox title={t('byCategory')}>{bars('category', name(lists.donation_category), 'category_id')}</ChartBox>
        <ChartBox title={t('byMethod')}>{bars('method', name(lists.payment_method), 'method_id')}</ChartBox>
        <ChartBox title={t('byType')}>{bars('type', name(form.types))}</ChartBox>
        <ChartBox title={t('byCity')}>{bars('city', (k) => k || t('notGiven'))}</ChartBox>
        <ChartBox title={t('byOrigin')}>{bars('foreign', (k) => (k === 'true' ? t('foreign') : t('local')))}</ChartBox>
      </div>
    </>
  );
}
