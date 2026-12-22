import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Card, CardBar } from '@/components/ui/card';
import { OpportunityForm } from '@/features/placement/components/Opportunities';
import { placementChoices } from '@/features/placement/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.place'))('addOpportunity') };
}

export default async function NewOpportunityPage() {
  await requireUser('/program/placement/opportunities/new');
  const me = await requirePermission('program.placement.edit');
  const [choices, t, tc] = await Promise.all([placementChoices(me, await getLocale()), getTranslations('work.place'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('opportunities'), href: '/program/placement/opportunities' }]} title={t('addOpportunity')} />
      <Card><CardBar>{t('addOpportunity')}</CardBar><OpportunityForm choices={choices} me={me.memberId} today={todayIST()} /></Card>
    </>
  );
}
