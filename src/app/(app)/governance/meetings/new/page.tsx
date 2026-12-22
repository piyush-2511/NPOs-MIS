import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { boardNames } from '@/features/board/queries';
import { MeetingForm } from '@/features/meetings/components/MeetingForm';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.meet'))('plan') };
}

export default async function NewMeetingPage() {
  await requireUser('/governance/meetings/new');
  const me = await requirePermission('governance.meeting.edit');
  const today = todayIST();
  const [{ meeting_type: types }, board, t, tc] = await Promise.all([listValues(me.organization.id, ['meeting_type'], await getLocale()), boardNames(me.organization.id, today), getTranslations('gov.meet'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/governance/meetings' }]} title={t('plan')} />
      <MeetingForm types={types} board={board} today={today} />
    </>
  );
}
