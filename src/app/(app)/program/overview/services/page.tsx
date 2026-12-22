import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { GroupedBars } from '@/components/patterns/GroupedBars';
import { HBars } from '@/components/patterns/HBars';
import { PageHead } from '@/components/patterns/PageHead';
import { yearStartMonth } from '@/features/donor-reports/queries';
import { PeriodForm } from '@/components/patterns/PeriodForm';
import { SelectField } from '@/components/patterns/Form';
import { ChartBox } from '@/features/program-dashboards/components/ChartBox';
import { periodRange } from '@/features/program-dashboards/period';
import { dashboardChoices, serviceCounts } from '@/features/program-dashboards/queries';
import { AGE_BANDS, OTHER, flatBars, splitByGender } from '@/features/program-dashboards/shape';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.dash'))('svcTitle') };
}

const UUID = /^[0-9a-f-]{36}$/i;

export default async function ServiceDashboardPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; branch?: string; provider?: string }> }) {
  await requireUser('/program/overview/services');
  const me = await requirePermission('program.report.view');
  const sp = await searchParams;
  const { from, to } = periodRange('custom', todayIST(), sp.from, sp.to, await yearStartMonth(me.organization.id));
  const branch = sp.branch && UUID.test(sp.branch) ? sp.branch : null;
  const provider = sp.provider && UUID.test(sp.provider) ? sp.provider : null;
  const locale = (await getLocale()) as Locale;
  const [data, choices, t, tc] = await Promise.all([
    serviceCounts(me.organization.id, locale, { branch, provider, from, to }), dashboardChoices(me.organization.id), getTranslations('work.dash'), getTranslations('admin'),
  ]);
  const gender = (k: string) => (k === OTHER ? t('otherGender') : (data.keys.gender?.find((g) => g.key === k)?.label ?? k));
  const text = (n: number) => formatNumber(n, locale);
  const common = { tableLabel: t('table'), emptyLabel: t('empty'), totalLabel: t('total'), locale };
  const age = splitByGender(data.rows, 'age_gender', [...AGE_BANDS], (a) => t(`bands.${a}`));
  const service = splitByGender(data.rows, 'service_gender', null, (a) => data.services.get(a) ?? a);
  service.groups = service.groups.slice(0, 12);
  const total = data.rows.filter((r) => r.chart === 'service_type').reduce((s, r) => s + r.n, 0);
  const list = (key: string, value: string) => `/program/services/availed?f_${key}=${value}&f_on_from=${from}&f_on_to=${to}${branch ? `&f_branch_id=${branch}` : ''}${provider ? `&f_provider_id=${provider}` : ''}`;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/overview' }]} title={t('svcTitle')} />
      <PeriodForm from={from} to={to} button={t('show')}>
        <SelectField name="branch" label={t('branch')} options={choices.branches.map((b) => ({ value: b.id, label: b.name }))} empty={t('allBranches')} defaultValue={branch ?? ''} />
        <SelectField name="provider" label={t('provider')} options={choices.providers.map((b) => ({ value: b.id, label: b.name }))} empty={t('allProviders')} defaultValue={provider ?? ''} />
      </PeriodForm>
      <p className="text-sm text-muted-foreground">{t('svcTotal', { n: text(total), count: total })}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartBox title={t('charts.svcAgeGender')}><GroupedBars title={t('charts.svcAgeGender')} groups={age.groups} series={age.keys.map(gender)} legend {...common} /></ChartBox>
        <ChartBox title={t('charts.svcGender')}><Flat items={flatBars(data.rows, 'gender', (a) => (a ? gender(a) : t('notGiven')), text)} empty={t('empty')} /></ChartBox>
        <ChartBox title={t('charts.serviceGender')} wide><GroupedBars title={t('charts.serviceGender')} groups={service.groups} series={service.keys.map(gender)} legend {...common} /></ChartBox>
        <ChartBox title={t('charts.department')}><Flat items={flatBars(data.rows, 'department', (a) => (a ? (data.departments.get(a) ?? a) : t('noDepartment')), text, (a) => list('department_id', a))} empty={t('empty')} /></ChartBox>
        <ChartBox title={t('charts.serviceType')}><Flat items={flatBars(data.rows, 'service_type', (a) => data.ids.get(a) ?? a, text)} empty={t('empty')} /></ChartBox>
      </div>
    </>
  );
}

function Flat({ items, empty }: { items: Parameters<typeof HBars>[0]['items']; empty: string }) {
  return items.length ? <HBars items={items} /> : <p className="text-sm text-muted-foreground">{empty}</p>;
}
