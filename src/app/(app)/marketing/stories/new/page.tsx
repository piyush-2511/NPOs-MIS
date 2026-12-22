import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { StoryForm } from '@/features/stories/components/StoryViews';
import { storyChoices } from '@/features/stories/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.story'))('add') };
}

export default async function NewStoryPage() {
  await requireUser('/marketing/stories/new');
  const me = await requirePermission('marketing.content.edit');
  const [choices, t, tc] = await Promise.all([storyChoices(me.organization.id, await getLocale()), getTranslations('mkt.story'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('pageTitle'), href: '/marketing/stories' }]} title={t('add')} />
      <StoryForm choices={choices} />
    </>
  );
}
