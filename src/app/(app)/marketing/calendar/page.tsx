import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { DaysCard, MonthView, PostTable } from '@/features/content-calendar/components/CalendarViews';
import { lastDay, monthOf } from '@/features/content-calendar/month';
import { postChoices, postsBetween, specialDays } from '@/features/content-calendar/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.calendar'))('title') };
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requireUser('/marketing/calendar');
  const me = await requirePermission('marketing.content.view');
  const org = me.organization.id;
  const today = todayIST();
  const month = monthOf((await searchParams).month, today);
  const [posts, days, choices, edit, t, tc] = await Promise.all([postsBetween(org, `${month}-01`, lastDay(month), true), specialDays(org), postChoices(org, await getLocale()), can('marketing.content.edit'), getTranslations('mkt.calendar'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')}>
        {edit && <Button asChild><Link href="/marketing/calendar/new" className="no-underline">{t('plan')}</Link></Button>}
      </PageHead>
      <MonthView month={month} today={today} posts={posts} days={days} canEdit={edit} />
      <PostTable posts={posts} choices={choices} />
      <DaysCard days={days} month={month} canEdit={edit} />
    </>
  );
}
