'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FlagIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { BoardName } from '@/features/board/queries';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { deleteResolutionAction, exportResolutionsAction, saveFollowUpAction, saveResolutionAction } from '../actions';
import type { Resolution } from '../queries';

export type Colleague = { memberId: string; name: string; active: boolean };
type OpenMeeting = { id: string; title: string; meets_on: string };
type Common = { board: BoardName[]; people: Colleague[]; today: string };

/** The parts of a decision that every table shows. */
function useParts({ board, people, today }: Common) {
  const t = useTranslations('gov.res');
  const locale = useLocale() as Locale;
  const who = (id: string | null) => board.find((b) => b.id === id)?.name;
  return {
    t, locale,
    result: (r: Resolution) => <Badge tone={r.passed ? 'ok' : 'bad'}>{r.passed ? t('passed') : t('failed')}</Badge>,
    votes: (r: Resolution) => `${r.votes_for} / ${r.votes_against} / ${r.abstained}`,
    movers: (r: Resolution) => [who(r.proposed_by), who(r.seconded_by)].filter(Boolean).join(', '),
    follow: (r: Resolution) => {
      if (!r.follow_up_by) return '';
      const name = people.find((p) => p.memberId === r.follow_up_by)?.name ?? '';
      const late = !r.follow_up_done_on && !!r.follow_up_due && r.follow_up_due < today;
      return <span className="flex flex-wrap items-center gap-1.5">{name}<Badge tone={r.follow_up_done_on ? 'ok' : late ? 'bad' : 'warn'}>{r.follow_up_done_on ? t('doneOn', { date: formatDate(r.follow_up_done_on, locale) }) : r.follow_up_due ? t('dueOn', { date: formatDate(r.follow_up_due, locale) }) : t('open')}</Badge></span>;
    },
  };
}

function RowButtons({ r, onEdit, onFollow }: { r: Resolution; onEdit: () => void; onFollow: () => void }) {
  const t = useTranslations('gov.res');
  const { pending, run } = useQuickSave();
  const signed = !!r.meeting?.signed_at;
  return (
    <div className="flex gap-1">
      {!signed && <Button variant="ghost" size="sm" onClick={onEdit} aria-label={t('editNamed', { number: r.number })}><PencilIcon aria-hidden /></Button>}
      <Button variant="ghost" size="sm" onClick={onFollow} aria-label={t('followNamed', { number: r.number })}><FlagIcon aria-hidden /></Button>
      {!signed && r.meeting_id && <Button variant="ghost" size="sm" disabled={pending} aria-label={t('deleteNamed', { number: r.number })} onClick={() => window.confirm(t('deleteAsk', { number: r.number })) && run(() => deleteResolutionAction({ id: r.id }), () => toast.success(t('deleted')))}><Trash2Icon aria-hidden /></Button>}
    </div>
  );
}

export function ResolutionList({ board, people, today, meetings, canEdit, ...table }: Common & { rows: Resolution[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; meetings: OpenMeeting[]; canEdit: boolean }) {
  const { t, locale, result, votes, movers, follow } = useParts({ board, people, today });
  const tc = useTranslations('admin');
  const sp = useSearchParams();
  const [edit, setEdit] = useState<Resolution | 'new' | null>(null);
  const [task, setTask] = useState<Resolution | null>(null);
  const columns: Column<Resolution>[] = [
    { key: 'number', label: t('number'), cell: (r) => <span className="whitespace-nowrap font-medium">{r.number}</span>, sortable: true, locked: true }, { key: 'text', label: t('text'), cell: (r) => <span className="line-clamp-3 max-w-md whitespace-pre-line">{r.resolution_text}</span> },
    { key: 'decided_on', label: t('date'), cell: (r) => formatDate(r.decided_on, locale), sortable: true }, { key: 'meeting', label: t('meeting'), cell: (r) => (r.meeting ? <Link href={`/governance/meetings/${r.meeting_id}`}>{r.meeting.title}</Link> : t('noMeeting')) },
    { key: 'movers', label: t('movers'), cell: movers }, { key: 'votes', label: t('votes'), cell: votes }, { key: 'result', label: t('result'), cell: result }, { key: 'follow', label: t('follow'), cell: follow },
    ...(canEdit ? [{ key: 'actions', label: tc('actions'), cell: (r: Resolution) => <RowButtons r={r} onEdit={() => setEdit(r)} onFollow={() => setTask(r)} />, locked: true }] : []),
  ];
  return (
    <>
      <DataTable {...table} columns={columns} rowKey={(r) => r.id} viewKey="resolutions" mobileTitle={(r) => <span className="flex flex-wrap items-center gap-2">{r.number} {result(r)}</span>} mobileSubtitle={(r) => r.resolution_text.slice(0, 120)} empty={t('none')}
        toolbar={<><DownloadButton label={t('excel')} make={() => exportResolutionsAction({ query: sp.toString() })} />{canEdit && <Button onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('record')}</Button>}</>} />
      {edit && <ResolutionDialog row={edit === 'new' ? undefined : edit} meetings={meetings} board={board} people={people} today={today} onClose={() => setEdit(null)} />}
      {task && <FollowDialog row={task} people={people} today={today} onClose={() => setTask(null)} />}
    </>
  );
}

/** The decisions of one meeting, on its own page. */
export function MeetingResolutions({ rows, meeting, canEdit, ...common }: Common & { rows: Resolution[]; meeting: OpenMeeting & { general: boolean; present: number; signed: boolean }; canEdit: boolean }) {
  const { t, result, votes, movers, follow } = useParts(common);
  const tc = useTranslations('admin');
  const [edit, setEdit] = useState<Resolution | 'new' | null>(null);
  const [task, setTask] = useState<Resolution | null>(null);
  return (
    <>
      <PlainTable caption={t('title')} empty={t('noneMeeting')} headers={[t('number'), t('text'), t('movers'), t('votes'), t('result'), t('follow'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((r) => ({ key: r.id, cells: [<span key="n" className="whitespace-nowrap font-medium">{r.number}</span>, <span key="t" className="whitespace-pre-line">{r.resolution_text}</span>, movers(r), votes(r), result(r), follow(r), ...(canEdit ? [<RowButtons key="a" r={r} onEdit={() => setEdit(r)} onFollow={() => setTask(r)} />] : [])] }))} />
      {canEdit && !meeting.signed && <div><Button size="sm" variant="quiet" onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('add')}</Button></div>}
      {edit && <ResolutionDialog row={edit === 'new' ? undefined : edit} fixed={meeting} meetings={[]} {...common} onClose={() => setEdit(null)} />}
      {task && <FollowDialog row={task} people={common.people} today={common.today} onClose={() => setTask(null)} />}
    </>
  );
}

const colleagueOptions = (people: Colleague[], current?: string | null) => people.filter((p) => p.active || p.memberId === current).map((p) => ({ value: p.memberId, label: p.name }));

function ResolutionDialog({ row, fixed, meetings, board, people, today, onClose }: Common & { row?: Resolution; fixed?: OpenMeeting & { general: boolean; present: number }; meetings: OpenMeeting[]; onClose: () => void }) {
  const t = useTranslations('gov.res');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save } = useSave();
  const [meetingId, setMeetingId] = useState(fixed?.id ?? row?.meeting_id ?? '');
  const [day, setDay] = useState(row?.decided_on ?? today);
  const meeting = fixed ?? meetings.find((m) => m.id === meetingId);
  const on = meeting?.meets_on ?? day;
  const known = meetings.some((m) => m.id === row?.meeting_id) || !row?.meeting ? [] : [{ value: row.meeting_id!, label: row.meeting.title }];
  // Whoever was on the board that day.
  const movers = board.filter((b) => (b.starts_on <= on && (!b.ends_on || b.ends_on >= on)) || b.id === row?.proposed_by || b.id === row?.seconded_by).map((b) => ({ value: b.id, label: b.name }));
  return (
    <FormDialog title={row ? t('editNamed', { number: row.number }) : t('record')} intro={fixed ? t('introMeeting', { n: fixed.present }) : t('intro')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveResolutionAction({ ...v, id: row?.id, meeting_id: meetingId, decided_on: on }), (number) => { toast.success(t('saved', { number })); onClose(); })}>
      <TextAreaField name="resolution_text" label={t('text')} hint={t('textHint')} required rows={4} maxLength={5000} defaultValue={row?.resolution_text} error={fields.resolution_text} />
      <FormGrid narrow>
        {!fixed && <SelectField name="meeting_id" label={t('meeting')} empty={t('noMeeting')} options={[...known, ...meetings.map((m) => ({ value: m.id, label: `${m.title}, ${formatDate(m.meets_on, locale)}` }))]} value={meetingId} onChange={(e) => setMeetingId(e.target.value)} error={fields.meeting_id} />}
        {!meetingId && <TextField name="decided_on" type="date" label={t('date')} required max={today} value={day} onChange={(e) => setDay(e.target.value)} error={fields.decided_on} />}
        <SelectField name="proposed_by" label={t('proposed')} required={!fixed?.general} empty={tc('choose')} options={movers} defaultValue={row?.proposed_by ?? ''} error={fields.proposed_by} />
        <SelectField name="seconded_by" label={t('seconded')} required={!fixed?.general} empty={tc('choose')} options={movers} defaultValue={row?.seconded_by ?? ''} error={fields.seconded_by} />
      </FormGrid>
      <div className="grid grid-cols-3 gap-x-4">
        <TextField name="votes_for" label={t('for')} required inputMode="numeric" defaultValue={row?.votes_for ?? ''} error={fields.votes_for} />
        <TextField name="votes_against" label={t('against')} inputMode="numeric" defaultValue={row?.votes_against ?? 0} error={fields.votes_against} />
        <TextField name="abstained" label={t('abstained')} inputMode="numeric" defaultValue={row?.abstained ?? 0} error={fields.abstained} />
      </div>
      <FormGrid narrow>
        <SelectField name="follow_up_by" label={t('followBy')} empty={t('nobody')} options={colleagueOptions(people, row?.follow_up_by)} defaultValue={row?.follow_up_by ?? ''} error={fields.follow_up_by} />
        <TextField name="follow_up_due" type="date" label={t('followDue')} defaultValue={row?.follow_up_due ?? ''} error={fields.follow_up_due} />
      </FormGrid>
    </FormDialog>
  );
}

function FollowDialog({ row, people, today, onClose }: { row: Resolution; people: Colleague[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.res');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('followNamed', { number: row.number })} intro={row.resolution_text.slice(0, 300)} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')} onSubmit={(v) => save(() => saveFollowUpAction({ ...v, id: row.id }), (number) => { toast.success(t('saved', { number })); onClose(); })}>
      <FormGrid narrow>
        <SelectField name="follow_up_by" label={t('followBy')} empty={t('nobody')} options={colleagueOptions(people, row.follow_up_by)} defaultValue={row.follow_up_by ?? ''} error={fields.follow_up_by} />
        <TextField name="follow_up_due" type="date" label={t('followDue')} defaultValue={row.follow_up_due ?? ''} error={fields.follow_up_due} />
        <TextField name="follow_up_done_on" type="date" label={t('followDone')} max={today} defaultValue={row.follow_up_done_on ?? ''} error={fields.follow_up_done_on} />
      </FormGrid>
    </FormDialog>
  );
}
