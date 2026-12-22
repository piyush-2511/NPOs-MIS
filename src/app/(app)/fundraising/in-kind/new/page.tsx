import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { chosenDonor } from '@/features/donors/queries';
import { InKindForm } from '@/features/in-kind/components/InKindViews';
import { inKindLists } from '@/features/in-kind/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.goods'))('add') };
}

export default async function NewInKindPage({ searchParams }: { searchParams: Promise<{ donor?: string }> }) {
  await requireUser('/fundraising/in-kind/new');
  const me = await requirePermission('fundraising.donation.add');
  const { donor } = await searchParams;
  const [lists, chosen, t, tc] = await Promise.all([inKindLists(me.organization.id, await getLocale()), chosenDonor(me.organization.id, donor), getTranslations('fund.goods'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/in-kind' }]} title={t('add')} />
      <InKindForm donor={chosen} lists={lists} today={todayIST()} />
    </>
  );
}
