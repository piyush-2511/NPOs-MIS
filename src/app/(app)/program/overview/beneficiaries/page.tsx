import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { GroupedBars } from '@/components/patterns/GroupedBars';
import { HBars } from '@/components/patterns/HBars';
import { PageHead } from '@/components/patterns/PageHead';
import { yearStartMonth } from '@/features/donor-reports/queries';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { SelectField } from '@/components/patterns/Form';
import { ChartBox } from '@/features/program-dashboards/components/ChartBox';
import { monthsBetween, periodRange } from '@/features/program-dashboards/period';
import { beneficiaryCounts, dashboardChoices } from '@/features/program-dashboards/queries';
import { AGE_BANDS, OTHER, byMonth, flatBars, splitByGender } from '@/features/program-dashboards/shape';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.dash'))('benTitle') };
}

const UUID = /^[0-9a-f-]{36}$/i;

export default async function BeneficiaryDashboardPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; branch?: string }> }) {
  await requireUser('/program/overview/beneficiaries');
  const me = await requirePermission('program.report.view');
  const sp = await searchParams;
  const { from, to } = periodRange('custom', todayIST(), sp.from, sp.to, await yearStartMonth(me.organization.id));
  const branch = sp.branch && UUID.test(sp.branch) ? sp.branch : null;
  const locale = (await getLocale()) as Locale;
  const [data, choices, t, tc] = await Promise.all([
    beneficiaryCounts(me.organization.id, locale, { branch, from, to }), dashboardChoices(me.organization.id), getTranslations('work.dash'), getTranslations('admin'),
  ]);
  const gender = (k: string) => (k === OTHER ? t('otherGender') : (data.keys.gender?.find((g) => g.key === k)?.label ?? k));
  const keyLabel = (list: string) => (k: string) => (k ? (data.keys[list]?.find((v) => v.key === k)?.label ?? k) : t('notGiven'));
  const text = (n: number) => formatNumber(n, locale);
  const common = { tableLabel: t('table'), emptyLabel: t('empty'), totalLabel: t('total'), locale };
  const age = splitByGender(data.rows, 'age_gender', [...AGE_BANDS], (a) => t(`bands.${a}`));
  const type = splitByGender(data.rows, 'type_gender', null, (a) => data.typeNames.get(a) ?? a);
  const months = monthsBetween(from, to);
  const monthLabel = (m: string) => new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
  const total = data.rows.filter((r) => r.chart === 'month').reduce((s, r) => s + r.n, 0);
  const list = (key: string, value: string) => `/program/beneficiaries?f_${key}=${value}&f_registered_from=${from}&f_registered_to=${to}${branch ? `&f_branch_id=${branch}` : ''}`;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/overview' }]} title={t('benTitle')} />
      <PeriodForm from={from} to={to} button={t('show')}>
        <SelectField name="branch" label={t('branch')} options={choices.branches.map((b) => ({ value: b.id, label: b.name }))} empty={t('allBranches')} defaultValue={branch ?? ''} />
      </PeriodForm>
      <p className="text-sm text-muted-foreground">{t('benTotal', { n: text(total), count: total })}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartBox title={t('charts.ageGender')}><GroupedBars title={t('charts.ageGender')} groups={age.groups} series={age.keys.map(gender)} legend {...common} /></ChartBox>
        <ChartBox title={t('charts.typeGender')}><GroupedBars title={t('charts.typeGender')} groups={type.groups} series={type.keys.map(gender)} legend {...common} /></ChartBox>
        <ChartBox title={t('charts.month')} wide><GroupedBars title={t('charts.month')} groups={byMonth(data.rows, 'month', months, monthLabel)} series={[t('registered')]} {...common} /></ChartBox>
        <ChartBox title={t('charts.gender')}><Flat items={flatBars(data.rows, 'gender', keyLabel('gender'), text, (a) => list('gender', a))} empty={t('empty')} /></ChartBox>
        <ChartBox title={t('charts.status')}><Flat items={flatBars(data.rows, 'status', (a) => data.ids.get(a) ?? a, text, (a) => list('status_id', a))} empty={t('empty')} /></ChartBox>
        <ChartBox title={t('charts.purpose')}><Flat items={flatBars(data.rows, 'purpose', keyLabel('purpose_of_visit'), text, (a) => list('purpose', a))} empty={t('empty')} /></ChartBox>
        <ChartBox title={t('charts.population')}><Flat items={flatBars(data.rows, 'population', keyLabel('population'), text, (a) => list('population', a))} empty={t('empty')} /></ChartBox>
      </div>
    </>
  );
}

function Flat({ items, empty }: { items: Parameters<typeof HBars>[0]['items']; empty: string }) {
  return items.length ? <HBars items={items} /> : <p className="text-sm text-muted-foreground">{empty}</p>;
}
