import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ReviewList } from '@/features/finance-entries/components/ReviewList';
import { reviewQueue } from '@/features/finance-entries/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.entries'))('reviewTitle') };
}

export default async function ReviewPage() {
  await requireUser('/finance/review');
  const me = await requirePermission('finance.review');
  const [{ rows, total }, t, tf, tc] = await Promise.all([reviewQueue(me), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('reviewTitle')} intro={t('reviewIntro')} />
      {total > rows.length && <p className="text-sm text-muted-foreground">{t('reviewFirst', { shown: rows.length, total })}</p>}
      <ReviewList rows={rows} />
    </>
  );
}
