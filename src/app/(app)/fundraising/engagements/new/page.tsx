import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { chosenDonor } from '@/features/donors/queries';
import { engagementChoices } from '@/features/engagements/queries';
import { EngagementForm } from '@/features/engagements/components/EngagementViews';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.eng'))('add') };
}

export default async function EngagementFormPage({ searchParams }: { searchParams: Promise<{ donor?: string }> }) {
  const { donor } = await searchParams;
  await requireUser('/fundraising/engagements/new');
  const me = await requirePermission('fundraising.engagement');
  const [item, choices, t, tc] = await Promise.all([chosenDonor(me.organization.id, donor), engagementChoices(me.organization.id, await getLocale()), getTranslations('fund.eng'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/engagements' }]} title={t('add')} />
      <EngagementForm donor={item} choices={choices} me={me.memberId} today={todayIST()} />
    </>
  );
}
