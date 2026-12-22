import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Card, CardBar } from '@/components/ui/card';
import { BatchForm } from '@/features/batch-work/components/BatchViews';
import { batchNames } from '@/features/batch-work/names';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.batch'))('create') };
}

export default async function NewBatchPage() {
  await requireUser('/program/batches/new');
  const me = await requirePermission('program.batch.edit');
  const [names, t, tc] = await Promise.all([batchNames(me.organization.id), getTranslations('work.batch'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/batches' }]} title={t('create')} />
      <Card><CardBar>{t('create')}</CardBar><BatchForm names={names} today={todayIST()} /></Card>
    </>
  );
}
