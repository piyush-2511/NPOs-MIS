import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { notFound } from 'next/navigation';
import { StoryForm } from '@/features/stories/components/StoryViews';
import { getStory, storyChoices } from '@/features/stories/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.story'))('story') };
}

export default async function StoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/marketing/stories/${id}`);
  const me = await requirePermission('marketing.content.view');
  const [found, choices, edit, t, tc] = await Promise.all([getStory(me.organization.id, id), storyChoices(me.organization.id, await getLocale()), can('marketing.content.edit'), getTranslations('mkt.story'), getTranslations('admin')]);
  if (!found) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('pageTitle'), href: '/marketing/stories' }]} title={found.story.title} />
      <StoryForm story={found.story} photos={found.photos} choices={choices} readOnly={!edit} />
    </>
  );
}
