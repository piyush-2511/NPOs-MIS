import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { boardNames } from '@/features/board/queries';
import { PolicyList } from '@/features/policies/components/PolicyViews';
import { listPolicies } from '@/features/policies/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { activeOptions } from '@/lib/forms/options';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.pol'))('title') };
}

export default async function PoliciesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/governance/policies');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const today = todayIST();
  const q = parseListQuery(await searchParams, { filters: ['category_id', 'state'], sorts: [] });
  const [all, { policy_category: categories }, board, canEdit, t, tc] = await Promise.all([listPolicies(org), listValues(org, ['policy_category'], await getLocale()), boardNames(org, today), can('governance.policy.edit'), getTranslations('gov.pol'), getTranslations('admin')]);
  const state = q.filters.state?.[0];
  const rows = all.filter((p) => (!q.q || p.title.toLowerCase().includes(q.q.toLowerCase())) && (!q.filters.category_id || p.category_id === q.filters.category_id[0]) && (state === 'old' ? !p.active : p.active && (state !== 'review' || p.review_on < today)));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <SearchForm fields={[
        { param: 'q', label: t('name'), type: 'text' }, { param: 'f_category_id', label: t('category'), type: 'select', options: activeOptions(categories, (c) => c.label) },
        { param: 'f_state', label: tc('status'), type: 'select', options: [{ value: 'review', label: t('reviewDue') }, { value: 'old', label: t('old') }] },
      ]} />
      <PolicyList rows={rows} categories={categories} board={board} today={today} canEdit={canEdit} />
    </>
  );
}
