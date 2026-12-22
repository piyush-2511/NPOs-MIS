import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ExternalForm } from '@/features/external-programs/components/ExternalViews';
import { externalChoices } from '@/features/external-programs/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ext'))('add') };
}

export default async function NewExternalPage() {
  await requireUser('/program/external-programs/new');
  const me = await requirePermission('program.external.edit');
  const [choices, t, tc] = await Promise.all([externalChoices(me, await getLocale()), getTranslations('work.ext'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/external-programs' }]} title={t('add')} />
      <ExternalForm choices={choices} today={todayIST()} />
    </>
  );
}
