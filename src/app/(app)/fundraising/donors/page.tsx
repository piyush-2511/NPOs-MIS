import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { DonorList } from '@/features/donors/components/DonorList';
import { DONOR_FILTERS, DONOR_SEARCH_BY, DONOR_SORTS, donorChoices, listDonors, recentDonations } from '@/features/donors/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donor'))('title') };
}

export default async function DonorsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/fundraising/donors');
  const me = await requirePermission('fundraising.donor.view');
  const sp = await searchParams;
  const q = parseListQuery(sp, { filters: DONOR_FILTERS, sorts: DONOR_SORTS });
  const [priv, seeMoney, add, edit, donate, engage, report] = await Promise.all([
    can('fundraising.donor.private'), can('fundraising.donation.view'), can('fundraising.donor.add'), can('fundraising.donor.edit'), can('fundraising.donation.add'), can('fundraising.engagement'), can('fundraising.report.view')]);
  const [choices, list, t, tc] = await Promise.all([donorChoices(me.organization.id, await getLocale()), listDonors(me, q, priv), getTranslations('fund.donor'), getTranslations('admin')]);
  const recent = seeMoney ? await recentDonations(list.rows.map((d) => d.id)) : null;
  const options = (key: string) => (choices.form.sections.flatMap((s) => s.fields).find((f) => f.key === key)?.options ?? []).filter((o) => o.active).map((o) => ({ value: o.value, label: o.label }));
  const query = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))).toString();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'f_by', label: t('searchBy'), type: 'select', options: DONOR_SEARCH_BY.filter((k) => k !== 'pan' || priv).map((k) => ({ value: k, label: t(`by.${k}`) })) },
          { param: 'q', label: t('searchValue'), type: 'text' },
          { param: 'f_type_id', label: t('type'), type: 'select', options: choices.form.types.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_category', label: t('category'), type: 'select', options: options('category'), advanced: true },
          { param: 'f_source', label: t('source'), type: 'select', options: options('source'), advanced: true },
          { param: 'f_status_id', label: t('status'), type: 'select', options: choices.statuses.map((s) => ({ value: s.id, label: s.label })), advanced: true },
          { param: 'f_tax_status_id', label: t('taxStatus'), type: 'select', options: choices.taxStatuses.map((s) => ({ value: s.id, label: s.label })), advanced: true },
          { param: 'f_registered_from', label: t('registeredFrom'), type: 'date', advanced: true },
          { param: 'f_registered_to', label: t('registeredTo'), type: 'date', advanced: true },
          { param: 'f_trash', label: t('trash'), type: 'select', options: [{ value: '1', label: t('inTrash') }], advanced: true },
        ]}
      />
      <DonorList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} recent={recent} query={query} can={{ add, edit, donate, engage, export: report }} />
    </>
  );
}
