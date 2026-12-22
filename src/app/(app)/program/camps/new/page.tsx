import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Card, CardBar } from '@/components/ui/card';
import { CampForm } from '@/features/camps/components/CampViews';
import { campChoices } from '@/features/camps/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.camp'))('add') };
}

export default async function NewCampPage() {
  await requireUser('/program/camps/new');
  const me = await requirePermission('program.camp.edit');
  const [choices, t, tc] = await Promise.all([campChoices(me, await getLocale()), getTranslations('work.camp'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/camps' }]} title={t('add')} />
      <Card><CardBar>{t('add')}</CardBar><CampForm choices={choices} today={todayIST()} /></Card>
    </>
  );
}
