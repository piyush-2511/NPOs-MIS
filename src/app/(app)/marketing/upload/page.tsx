import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { Card, CardBar } from '@/components/ui/card';
import { StorageNotice } from '@/features/media-storage/components/StorageNotice';
import { storageState } from '@/features/media-storage/queries';
import { PhotoGrid } from '@/features/photos/components/PhotoGrid';
import { UploadForm } from '@/features/photos/components/UploadForm';
import { myUploads, photoChoices } from '@/features/photos/queries';
import { getProfile, requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.upload'))('title') };
}

export default async function UploadPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser('/marketing/upload');
  const me = await requirePermission('marketing.photo.upload');
  const org = me.organization.id;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [choices, mine, space, profile, t, tc] = await Promise.all([photoChoices(org, await getLocale()), myUploads(org, user.id, page), storageState(org), getProfile(), getTranslations('mkt.upload'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <StorageNotice state={space} />
      {space.full ? null : <UploadForm orgId={org} choices={choices} today={todayIST()} takenBy={profile?.full_name ?? ''} />}
      <Card>
        <CardBar>{t('mine', { n: mine.total })}</CardBar>
        <PhotoGrid photos={mine.rows} activities={choices.activities} empty={t('noneYet')} showStatus />
        {mine.total > page * 24 && <p><Link href={`/marketing/upload?page=${page + 1}`}>{t('older')}</Link></p>}
      </Card>
    </>
  );
}
