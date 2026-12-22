import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { DepartmentsList } from '@/features/organisation/components/DepartmentsList';
import { listDepartments } from '@/features/organisation/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.departments'))('title') };
}

export default async function DepartmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/admin/departments');
  const me = await requirePermission('admin.branches');
  const q = parseListQuery(await searchParams, { filters: [], sorts: ['name'] });
  const [data, t] = await Promise.all([listDepartments(me, q), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('departments.title')} />
      <SearchForm fields={[{ param: 'q', label: t('departments.name'), type: 'text' }]} />
      <DepartmentsList {...data} page={q.page} pageSize={q.size} sort={q.sort} />
    </>
  );
}
