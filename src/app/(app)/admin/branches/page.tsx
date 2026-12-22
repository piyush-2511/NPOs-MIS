import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { BranchesList } from '@/features/organisation/components/BranchesList';
import { listBranches } from '@/features/organisation/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.branches'))('title') };
}

export default async function BranchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/admin/branches');
  const me = await requirePermission('admin.branches');
  const q = parseListQuery(await searchParams, { filters: ['status'], sorts: ['name', 'code', 'city'] });
  const [data, t] = await Promise.all([listBranches(me, q), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('branches.title')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('branches.search'), type: 'text' },
          { param: 'f_status', label: t('status'), type: 'select', options: [{ value: 'active', label: t('active') }, { value: 'inactive', label: t('inactive') }] },
        ]}
      />
      <BranchesList {...data} page={q.page} pageSize={q.size} sort={q.sort} />
    </>
  );
}
