import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PlainTable } from '@/components/patterns/PlainTable';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Card, CardBar } from '@/components/ui/card';
import Link from 'next/link';
import { donorChoices, upcomingOccasions } from '@/features/donors/queries';
import { EngagementList } from '@/features/engagements/components/EngagementViews';
import { engagementChoices, listEngagements } from '@/features/engagements/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.eng'))('title') };
}

export default async function EngagementsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/fundraising/engagements');
  const me = await requirePermission('fundraising.donor.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const q = parseListQuery(await searchParams, { filters: ['member_id', 'type_id', 'medium_id', 'direction', 'on'], sorts: ['engaged_on'] });
  const [choices, list, days, donors, edit, t, tc] = await Promise.all([
    engagementChoices(org, locale), listEngagements(me, q), upcomingOccasions(org, 30), donorChoices(org, locale), can('fundraising.engagement'), getTranslations('fund.eng'), getTranslations('admin')]);
  const fields = donors.form.sections.flatMap((s) => s.fields);
  const label = (key: string, v: string | null) => fields.find((f) => f.key === key)?.options.find((o) => o.value === v)?.label ?? v ?? '';
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('donor'), type: 'text' }, { param: 'f_type_id', label: t('type'), type: 'select', options: choices.lists.engagement_type.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_member_id', label: t('user'), type: 'select', options: choices.people.map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_medium_id', label: t('medium'), type: 'select', options: choices.lists.engagement_medium.map((x) => ({ value: x.id, label: x.label })), advanced: true },
          { param: 'f_direction', label: t('direction'), type: 'select', options: (['to_donor', 'from_donor'] as const).map((k) => ({ value: k, label: t(`directions.${k}`) })), advanced: true },
          { param: 'f_on_from', label: t('from'), type: 'date', advanced: true }, { param: 'f_on_to', label: t('to'), type: 'date', advanced: true },
        ]}
      />
      <EngagementList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={edit} />
      <Card>
        <CardBar>{t('occasions')}</CardBar>
        <PlainTable caption={t('occasions')} empty={t('noOccasions')} headers={[t('date'), t('donor'), t('occasion'), t('relationship'), t('contact')]}
          rows={days.map((d, i) => ({ key: `${d.donor_id}${i}`, cells: [formatDate(d.falls_on, locale), <Link key="n" href={`/fundraising/donors/${d.donor_id}?tab=occasions`}>{d.name}</Link>, label('occasions__type', d.occasion), label('occasions__relationship', d.relationship), [d.phone, d.email].filter(Boolean).join(', ')] }))} />
      </Card>
    </>
  );
}
