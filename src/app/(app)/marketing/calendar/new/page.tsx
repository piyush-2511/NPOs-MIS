import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PostForm } from '@/features/content-calendar/components/PostForm';
import { postChoices, specialDays } from '@/features/content-calendar/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { localName } from '@/lib/i18n/label';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.post'))('add') };
}

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ date?: string; day?: string }> }) {
  await requireUser('/marketing/calendar/new');
  const me = await requirePermission('marketing.content.edit');
  const { date, day } = await searchParams;
  const locale = await getLocale();
  const [choices, days, t, tl, tc] = await Promise.all([postChoices(me.organization.id, locale), day ? specialDays(me.organization.id) : [], getTranslations('mkt.post'), getTranslations('mkt.calendar'), getTranslations('admin')]);
  const special = days.find((d) => d.id === day);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: tl('title'), href: '/marketing/calendar' }]} title={t('add')} />
      <PostForm choices={choices} date={date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined} dayName={special && localName(locale, special.name, special.name_hi)} />
    </>
  );
}
