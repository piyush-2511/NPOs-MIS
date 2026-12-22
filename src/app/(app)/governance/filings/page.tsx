import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { FilingList } from '@/features/filings/components/FilingViews';
import { FILING_FILTERS, FILING_SORTS, listFilings } from '@/features/filings/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { activeOptions } from '@/lib/forms/options';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.fil'))('title') };
}

export default async function FilingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/governance/filings');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const today = todayIST();
  const q = parseListQuery(await searchParams, { filters: FILING_FILTERS, sorts: FILING_SORTS });
  const [list, { filing_type: types }, users, canEdit, t, tc] = await Promise.all([listFilings(org, q, today), listValues(org, ['filing_type'], await getLocale()), colleagues(org), can('governance.compliance.edit'), getTranslations('gov.fil'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('ca')} />
      <SearchForm fields={[
        { param: 'q', label: t('search'), type: 'text' }, { param: 'f_type_id', label: t('type'), type: 'select', options: activeOptions(types, (x) => x.label) },
        { param: 'f_state', label: t('status'), type: 'select', options: (['open', 'overdue', 'filed'] as const).map((k) => ({ value: k, label: t(`states.${k}`) })) },
        { param: 'f_owner_id', label: t('owner'), type: 'select', options: users.filter((u) => u.active).map((u) => ({ value: u.memberId, label: u.name })) },
      ]} />
      <FilingList {...list} page={q.page} pageSize={q.size} sort={q.sort} types={types} people={users.map(({ memberId, name, active }) => ({ memberId, name, active }))} today={today} canEdit={canEdit} />
    </>
  );
}
