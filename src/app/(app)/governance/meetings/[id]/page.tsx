import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Card, CardBar } from '@/components/ui/card';
import { boardNames } from '@/features/board/queries';
import { AttendanceCard, MeetingButtons, MeetingStatus, MinutesCard } from '@/features/meetings/components/MeetingViews';
import { getMeeting, meetingPeople, meetingQuorum } from '@/features/meetings/queries';
import { MeetingResolutions } from '@/features/resolutions/components/ResolutionViews';
import { resolutionsOf } from '@/features/resolutions/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { colleagues } from '@/lib/org/colleagues';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.meet'))('meeting') };
}

export default async function MeetingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/governance/meetings/${id}`);
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const m = await getMeeting(org, id);
  if (!m) notFound();
  const today = todayIST();
  const locale = (await getLocale()) as Locale;
  const [people, quorum, decisions, board, users, lists, canEdit, canSign, t, tr, tc] = await Promise.all([
    meetingPeople(id), meetingQuorum(id), resolutionsOf(org, id), boardNames(org, today), colleagues(org), listValues(org, ['meeting_type', 'board_role'], locale), can('governance.meeting.edit'), can('governance.meeting.sign'), getTranslations('gov.meet'), getTranslations('gov.res'), getTranslations('admin')]);
  const type = lists.meeting_type.find((x) => x.id === m.type_id);
  const who = (x: string | null) => board.find((b) => b.id === x)?.name;
  const open = m.meets_on <= today && m.status !== 'cancelled';
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/governance/meetings' }]} title={m.title}><MeetingButtons meeting={m} today={today} canEdit={canEdit} /></PageHead>
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card className="space-y-3">
          <CardBar>{t('details')}<MeetingStatus status={m.status} /></CardBar>
          <Details items={[[t('type'), type?.label], [t('when'), `${formatDate(m.meets_on, locale)}, ${m.starts_at}`], [t('heldAs'), t(`held.${m.held_as}`)], [t('venue'), /^https?:\/\/\S+$/.test(m.venue) ? <a key="v" href={m.venue} target="_blank" rel="noreferrer">{m.venue}</a> : m.venue], [t('chair'), who(m.chair_id)], [t('secretary'), who(m.secretary_id)], [t('note'), m.note],
            [t('noticeState'), m.notice_sent_at ? t('noticeOn', { date: formatDate(m.notice_sent_at, locale), n: m.notice_count ?? 0 }) : m.status === 'scheduled' ? t('noticeNot') : null]]} />
        </Card>
        <Card className="space-y-3"><CardBar>{t('agenda')}</CardBar><ol className="list-decimal space-y-1.5 pl-5 text-sm">{m.agenda.map((a, i) => <li key={i}>{a}</li>)}</ol></Card>
      </div>
      {m.status === 'scheduled' && !open && <Card className="space-y-3"><p className="text-sm">{t('onTheDay')}</p></Card>}
      {open && (
        <>
          <AttendanceCard key={`a${m.signed_at}`} meeting={m} people={people} roles={lists.board_role} needed={quorum.needed} canEdit={canEdit} />
          <Card className="space-y-3">
            <CardBar>{tr('title')}</CardBar>
            <MeetingResolutions rows={decisions} meeting={{ id: m.id, title: m.title, meets_on: m.meets_on, general: type?.behaviour === 'general', present: quorum.present, signed: !!m.signed_at }} board={board} people={users.map(({ memberId, name, active }) => ({ memberId, name, active }))} today={today} canEdit={canEdit} />
          </Card>
          <MinutesCard key={`m${m.signed_at}`} meeting={m} enough={quorum.present >= quorum.needed} canEdit={canEdit} canSign={canSign} />
        </>
      )}
    </>
  );
}
