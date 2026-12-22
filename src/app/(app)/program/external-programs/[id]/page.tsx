import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ExternalForm } from '@/features/external-programs/components/ExternalViews';
import { externalChoices, getExternal } from '@/features/external-programs/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ext'))('title') };
}

export default async function ExternalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/external-programs/${id}`);
  const me = await requirePermission('program.external.edit');
  const [item, choices, t, tc] = await Promise.all([getExternal(me.organization.id, id), externalChoices(me, await getLocale()), getTranslations('work.ext'), getTranslations('admin')]);
  if (!item) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/external-programs' }]} title={item.name} />
      <ExternalForm item={item} choices={choices} today={todayIST()} />
    </>
  );
}
