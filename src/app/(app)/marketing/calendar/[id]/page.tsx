import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { notFound } from 'next/navigation';
import { PostForm } from '@/features/content-calendar/components/PostForm';
import { getPost, postChoices } from '@/features/content-calendar/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.post'))('post') };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/marketing/calendar/${id}`);
  const me = await requirePermission('marketing.content.view');
  const [found, choices, edit, t, tl, tc] = await Promise.all([getPost(me.organization.id, id), postChoices(me.organization.id, await getLocale()), can('marketing.content.edit'), getTranslations('mkt.post'), getTranslations('mkt.calendar'), getTranslations('admin')]);
  if (!found) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: tl('title'), href: '/marketing/calendar' }]} title={found.post.title} />
      <PostForm post={found.post} photos={found.photos} choices={choices} readOnly={!edit} />
    </>
  );
}
