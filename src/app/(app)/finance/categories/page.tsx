import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { CategoriesList } from '@/features/finance-setup/components/CategoriesList';
import { categories } from '@/features/finance-setup/queries';
import { KINDS } from '@/features/finance-setup/schema';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.setup'))('categories') };
}

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/categories');
  const { organization } = await requirePermission('finance.setup');
  const q = parseListQuery(await searchParams, { filters: ['kind'], sorts: [] });
  const [rows, t, tf, tc] = await Promise.all([categories(organization.id), getTranslations('finance.setup'), getTranslations('finance'), getTranslations('admin')]);
  const kind = q.filters.kind?.[0];
  const shown = rows.filter((c) => (!kind || c.kind === kind) && `${c.label} ${c.tally_ledger}`.toLowerCase().includes(q.q.toLowerCase()));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('categories')} intro={t('categoriesIntro')} />
      <SearchForm fields={[{ param: 'q', label: t('label'), type: 'text' }, { param: 'f_kind', label: t('kind'), type: 'select', options: KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) })) }]} />
      <CategoriesList rows={shown} />
    </>
  );
}
