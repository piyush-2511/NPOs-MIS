import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { notFound } from 'next/navigation';
import { InKindForm } from '@/features/in-kind/components/InKindViews';
import { getInKind, inKindLists } from '@/features/in-kind/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.goods'))('edit') };
}

export default async function EditInKindPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/fundraising/in-kind/${id}/edit`);
  const me = await requirePermission('fundraising.donation.add');
  const [gift, lists, t, tc] = await Promise.all([getInKind(me.organization.id, id), inKindLists(me.organization.id, await getLocale()), getTranslations('fund.goods'), getTranslations('admin')]);
  if (!gift || gift.cancelled_at) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/in-kind' }]} title={t('edit')} />
      <InKindForm gift={gift} lists={lists} today={todayIST()} />
    </>
  );
}
