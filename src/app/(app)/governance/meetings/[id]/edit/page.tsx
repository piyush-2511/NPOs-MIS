import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound, redirect } from 'next/navigation';
import { PageHead } from '@/components/patterns/PageHead';
import { boardNames } from '@/features/board/queries';
import { MeetingForm } from '@/features/meetings/components/MeetingForm';
import { getMeeting } from '@/features/meetings/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.meet'))('edit') };
}

export default async function EditMeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/governance/meetings/${id}/edit`);
  const me = await requirePermission('governance.meeting.edit');
  const today = todayIST();
  const [m, { meeting_type: types }, board, t, tc] = await Promise.all([getMeeting(me.organization.id, id), listValues(me.organization.id, ['meeting_type'], await getLocale()), boardNames(me.organization.id, today), getTranslations('gov.meet'), getTranslations('admin')]);
  if (!m) notFound();
  if (m.signed_at) redirect(`/governance/meetings/${id}`);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/governance/meetings' }, { label: m.title, href: `/governance/meetings/${id}` }]} title={t('edit')} />
      <MeetingForm meeting={m} types={types} board={board} today={today} />
    </>
  );
}
