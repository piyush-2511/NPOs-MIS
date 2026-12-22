import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { notFound } from 'next/navigation';
import { engagementChoices, getEngagement } from '@/features/engagements/queries';
import { EngagementForm } from '@/features/engagements/components/EngagementViews';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.eng'))('edit') };
}

export default async function EngagementFormPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/fundraising/engagements/${id}`);
  const me = await requirePermission('fundraising.engagement');
  const [item, choices, t, tc] = await Promise.all([getEngagement(me.organization.id, id), engagementChoices(me.organization.id, await getLocale()), getTranslations('fund.eng'), getTranslations('admin')]);
  if (!item) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/engagements' }]} title={t('edit')} />
      <EngagementForm item={item} choices={choices} me={me.memberId} today={todayIST()} />
    </>
  );
}
