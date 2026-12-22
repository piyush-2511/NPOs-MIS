'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { LockIcon, MailIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { Form, TextAreaField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { cancelMeetingAction, minutesPdfAction, saveAttendanceAction, saveMinutesAction, sendNoticeAction, signMinutesAction } from '../actions';
import type { Meeting, MeetingRow, Person } from '../queries';

export function MeetingStatus({ status }: { status: string }) {
  const t = useTranslations('gov.meet');
  return <Badge tone={status === 'held' ? 'ok' : status === 'scheduled' ? 'info' : 'neutral'}>{t(`statuses.${status}`)}</Badge>;
}

export function MeetingList({ types, canEdit, ...table }: { rows: MeetingRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; types: ListValue[]; canEdit: boolean }) {
  const t = useTranslations('gov.meet');
  const locale = useLocale() as Locale;
  const type = (m: MeetingRow) => types.find((x) => x.id === m.type_id)?.label ?? '';
  const minutes = (m: MeetingRow) => (m.status !== 'held' ? '' : <Badge tone={m.signed_at ? 'ok' : 'warn'}>{m.signed_at ? t('signed') : m.written ? t('unsigned') : t('unwritten')}</Badge>);
  const columns: Column<MeetingRow>[] = [
    { key: 'title', label: t('meeting'), cell: (m) => <Link href={`/governance/meetings/${m.id}`} className="font-medium">{m.title}</Link>, sortable: true, locked: true }, { key: 'type', label: t('type'), cell: type },
    { key: 'meets_on', label: t('when'), cell: (m) => `${formatDate(m.meets_on, locale)}, ${m.starts_at.slice(0, 5)}`, sortable: true }, { key: 'present', label: t('present'), cell: (m) => (m.status === 'held' ? m.present : ''), align: 'right' },
    { key: 'minutes', label: t('minutes'), cell: minutes }, { key: 'status', label: t('status'), cell: (m) => <MeetingStatus status={m.status} /> },
  ];
  return (
    <DataTable {...table} columns={columns} rowKey={(m) => m.id} viewKey="meetings" mobileTitle={(m) => <span className="flex flex-wrap items-center gap-2"><Link href={`/governance/meetings/${m.id}`}>{m.title}</Link> <MeetingStatus status={m.status} /></span>} mobileSubtitle={(m) => `${formatDate(m.meets_on, locale)} · ${type(m)}`} empty={t('none')}
      toolbar={canEdit && <Button asChild><Link href="/governance/meetings/new" className="no-underline"><PlusIcon aria-hidden /> {t('plan')}</Link></Button>} />
  );
}

/** Buttons at the top of a meeting: notice, cancel, minutes as PDF. */
export function MeetingButtons({ meeting: m, today, canEdit }: { meeting: Meeting; today: string; canEdit: boolean }) {
  const t = useTranslations('gov.meet');
  const te = useTranslations('admin.errors');
  const { pending, run } = useQuickSave();
  const [sending, setSending] = useState(false);
  async function send() {
    if (!window.confirm(m.notice_sent_at ? t('noticeAgain') : t('noticeAsk'))) return;
    setSending(true);
    let at: number | null = 0;
    let sent = 0;
    while (at !== null) {
      const res: Awaited<ReturnType<typeof sendNoticeAction>> = await sendNoticeAction({ id: m.id, from: at, sent });
      if (!res.ok) { toast.error(te(res.error)); break; }
      ({ sent, next: at } = res.data);
      if (at !== null) continue;
      if (sent) toast.success(t('noticeSent', { n: sent }));
      if (res.data.failed) toast.error(t('noticeFailed', { n: res.data.failed }));
      if (res.data.noEmail) toast.info(t('noticeNoEmail', { n: res.data.noEmail }));
    }
    setSending(false);
    run(async () => ({ ok: true, data: null }));
  }
  return (
    <>
      {canEdit && m.status === 'scheduled' && m.meets_on >= today && <Button disabled={sending} onClick={send}><MailIcon aria-hidden /> {sending ? t('noticeSending') : t('notice')}</Button>}
      {canEdit && !m.signed_at && <Button asChild variant="quiet"><Link href={`/governance/meetings/${m.id}/edit`} className="no-underline">{t('edit')}</Link></Button>}
      {canEdit && m.status === 'scheduled' && <Button variant="destructive" disabled={pending} onClick={() => window.confirm(t('cancelAsk')) && run(() => cancelMeetingAction({ id: m.id, cancelled: true }), () => toast.success(t('cancelled')))}>{t('cancelMeeting')}</Button>}
      {canEdit && m.status === 'cancelled' && <Button variant="quiet" disabled={pending} onClick={() => run(() => cancelMeetingAction({ id: m.id, cancelled: false }))}>{t('planAgain')}</Button>}
      {m.minutes && <DownloadButton label={m.signed_at ? t('pdf') : t('pdfDraft')} make={() => minutesPdfAction({ id: m.id })} />}
    </>
  );
}

const keyOf = (p: Person) => p.board_member_id ?? p.association_member_id!;

export function AttendanceCard({ meeting: m, people, roles, needed, canEdit }: { meeting: Meeting; people: Person[]; roles: ListValue[]; needed: number; canEdit: boolean }) {
  const t = useTranslations('gov.meet');
  const tc = useTranslations('admin');
  const { pending, run } = useQuickSave();
  const [here, setHere] = useState(() => new Set(people.filter((p) => p.present).map(keyOf)));
  const [find, setFind] = useState('');
  const locked = !canEdit || !!m.signed_at;
  const set = (id: string, on: boolean) => setHere((s) => { const n = new Set(s); if (on) n.add(id); else n.delete(id); return n; });
  const enough = here.size >= needed;
  const long = people.length > 20;
  const shown = people.filter((p) => !find || `${p.name} ${p.number ?? ''}`.toLowerCase().includes(find.toLowerCase()));
  return (
    <Card className="space-y-3">
      <CardBar>{t('attendance')}<Badge tone={enough ? 'ok' : 'warn'}>{t('presentOf', { n: here.size, all: people.length })}</Badge></CardBar>
      <p className="text-sm text-muted-foreground">{t('quorumText', { n: needed })} {t('quorumRules')}</p>
      {!people.length && <p className="text-sm">{t('nobody')}</p>}
      {long && <Input type="search" value={find} onChange={(e) => setFind(e.target.value)} aria-label={t('findPerson')} placeholder={t('findPerson')} className="max-w-xs" />}
      <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <li key={keyOf(p)}>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <Checkbox checked={here.has(keyOf(p))} disabled={locked} onCheckedChange={(v) => set(keyOf(p), v === true)} />
              <span>{p.name}<span className="ml-1.5 text-muted-foreground">{p.number ?? roles.find((r) => r.id === p.role_id)?.label}</span></span>
            </label>
          </li>
        ))}
      </ul>
      {!locked && people.length > 0 && (
        <div className="flex justify-end">
          <Button disabled={pending} onClick={() => run(() => saveAttendanceAction({ id: m.id, board: people.filter((p) => p.board_member_id && here.has(p.board_member_id)).map((p) => p.board_member_id), members: people.filter((p) => p.association_member_id && here.has(p.association_member_id)).map((p) => p.association_member_id) }), () => toast.success(t('attendanceSaved')))}>{pending ? tc('saving') : t('saveAttendance')}</Button>
        </div>
      )}
    </Card>
  );
}

export function MinutesCard({ meeting: m, enough, canEdit, canSign }: { meeting: Meeting; enough: boolean; canEdit: boolean; canSign: boolean }) {
  const t = useTranslations('gov.meet');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save } = useSave();
  const sign = useQuickSave();
  const [text, setText] = useState(m.minutes ?? '');
  const changed = text.trim() !== (m.minutes ?? '');
  if (m.signed_at) {
    return (
      <Card className="space-y-3">
        <CardBar>{t('minutes')}<Badge tone="ok"><LockIcon className="size-3.5" aria-hidden /> {t('signed')}</Badge></CardBar>
        <p className="text-sm text-muted-foreground">{t('signedLine', { name: m.signed_facts?.signed_by ?? '', date: formatDate(m.signed_at, locale) })} {t('lockedLine')}</p>
        <p className="max-w-4xl whitespace-pre-line text-sm">{m.minutes}</p>
      </Card>
    );
  }
  return (
    <Card className="space-y-3">
      <CardBar>{t('minutes')}</CardBar>
      {canEdit ? (
        <Form error={error} onSubmit={() => save(() => saveMinutesAction({ id: m.id, minutes: text }), () => toast.success(t('minutesSaved')))}>
          <TextAreaField name="minutes" label={t('minutesLabel')} hint={t('minutesHint')} required rows={10} maxLength={50000} value={text} onChange={(e) => setText(e.target.value)} error={fields.minutes} />
          <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : t('saveMinutes')}</Button></div>
        </Form>
      ) : <p className="max-w-4xl whitespace-pre-line text-sm">{m.minutes ?? t('unwritten')}</p>}
      {canSign && m.minutes && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <p className="text-sm text-muted-foreground">{changed ? t('saveFirst') : enough ? t('signIntro') : t('signFew')}</p>
          <Button disabled={sign.pending || !enough || changed} onClick={() => window.confirm(t('signAsk')) && sign.run(() => signMinutesAction({ id: m.id }), () => toast.success(t('signedNow')))}><LockIcon aria-hidden /> {t('sign')}</Button>
        </div>
      )}
    </Card>
  );
}
