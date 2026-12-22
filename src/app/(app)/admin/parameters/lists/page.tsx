import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ListsEditor } from '@/features/parameters/components/ListsEditor';
import { listsSetup } from '@/features/parameters/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.params'))('lists') };
}

export default async function ListsPage({ searchParams }: { searchParams: Promise<{ list?: string }> }) {
  await requireUser('/admin/parameters/lists');
  const me = await requirePermission('admin.parameters');
  const { list } = await searchParams;
  const [setup, t] = await Promise.all([listsSetup(me, list), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('params.title') }]} title={t('params.lists')} intro={t('params.listsIntro')} />
      <ListsEditor {...setup} />
    </>
  );
}
