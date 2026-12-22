import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { LinkList } from '@/features/donor-links/components/LinkViews';
import { listLinks } from '@/features/donor-links/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.links'))('title') };
}

export default async function LinksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/fundraising/links');
  const me = await requirePermission('fundraising.donor.view');
  const q = parseListQuery(await searchParams, { filters: [], sorts: ['name'] });
  const [list, t, tc] = await Promise.all([listLinks(me, q), getTranslations('fund.links'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <SearchForm fields={[{ param: 'q', label: t('donor'), type: 'text' }]} />
      <LinkList {...list} page={q.page} pageSize={q.size} sort={q.sort} />
    </>
  );
}
