import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { InKindList } from '@/features/in-kind/components/InKindViews';
import { inKindLists, listInKind } from '@/features/in-kind/queries';
import { donorChoices } from '@/features/donors/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.goods'))('title') };
}

export default async function InKindPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/fundraising/in-kind');
  const me = await requirePermission('fundraising.donation.view');
  const q = parseListQuery(await searchParams, { filters: ['item_id', 'type', 'on'], sorts: ['donated_on', 'value_inr'] });
  const locale = await getLocale();
  const [lists, donors, list, add, t, tc] = await Promise.all([
    inKindLists(me.organization.id, locale), donorChoices(me.organization.id, locale), listInKind(me, q), can('fundraising.donation.add'), getTranslations('fund.goods'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('donor'), type: 'text' }, { param: 'f_item_id', label: t('item'), type: 'select', options: lists.in_kind_item.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_type', label: t('donorType'), type: 'select', options: donors.form.types.map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_on_from', label: t('from'), type: 'date', advanced: true }, { param: 'f_on_to', label: t('to'), type: 'date', advanced: true },
        ]}
      />
      <InKindList {...list} page={q.page} pageSize={q.size} sort={q.sort} lists={lists} canAdd={add} />
    </>
  );
}
