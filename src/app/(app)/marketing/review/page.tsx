import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ReviewBoard } from '@/features/photos/components/ReviewBoard';
import { photoChoices, waitingPhotos } from '@/features/photos/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.review'))('title') };
}

export default async function ReviewPage() {
  await requireUser('/marketing/review');
  const me = await requirePermission('marketing.photo.review');
  const [choices, waiting, t, tc] = await Promise.all([photoChoices(me.organization.id, await getLocale()), waitingPhotos(me.organization.id), getTranslations('mkt.review'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <ReviewBoard photos={waiting.rows} total={waiting.total} activities={choices.activities} programs={choices.programs} />
    </>
  );
}
