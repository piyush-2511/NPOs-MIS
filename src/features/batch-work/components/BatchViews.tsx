'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { Form, FormDialog, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { WhoPicker } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { addMemberAction, closeBatchAction, removeMemberAction, saveBatchAction, saveMemberAction } from '../actions';
import type { BatchRow, MemberRow } from '../queries';

type Named = { id: string; name: string; active: boolean };
export type BatchNames = { branches: Named[]; programs: Named[]; people: { memberId: string; name: string; active: boolean }[] };

const mainCoordinator = (b: BatchRow, n: BatchNames) => n.people.find((p) => p.memberId === [...b.coordinators].sort((x, y) => x.sort - y.sort)[0]?.member_id)?.name ?? '';

export function BatchList({ names, canEdit, ...table }: { rows: BatchRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; names: BatchNames; canEdit: boolean }) {
  const t = useTranslations('work.batch');
  const locale = useLocale() as Locale;
  const columns: Column<BatchRow>[] = [
    { key: 'name', label: t('name'), cell: (b) => <Link href={`/program/batches/${b.id}`} className="font-medium">{b.name}</Link>, sortable: true, locked: true },
    { key: 'formed_on', label: t('formedOn'), cell: (b) => formatDate(b.formed_on, locale), sortable: true },
    { key: 'coordinator', label: t('coordinator'), cell: (b) => mainCoordinator(b, names) },
    { key: 'members', label: t('members'), cell: (b) => b.members[0]?.count ?? 0 },
    { key: 'branch', label: t('branch'), cell: (b) => names.branches.find((x) => x.id === b.branch_id)?.name ?? '' },
    { key: 'program', label: t('program'), cell: (b) => names.programs.find((x) => x.id === b.program_id)?.name ?? '' },
    { key: 'state', label: t('state'), cell: (b) => (b.closed_on ? <Badge>{t('closedOn', { date: formatDate(b.closed_on, locale) })}</Badge> : <Badge tone="ok">{t('open')}</Badge>) },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(b) => b.id} viewKey="batches" empty={t('none')}
      mobileTitle={(b) => b.name} mobileSubtitle={(b) => `${formatDate(b.formed_on, locale)} · ${t('memberCount', { n: b.members[0]?.count ?? 0 })}`}
      toolbar={canEdit && <Button asChild><Link href="/program/batches/new" className="no-underline"><PlusIcon aria-hidden /> {t('create')}</Link></Button>}
    />
  );
}

/** "Create Batch", or the details of one batch. */
export function BatchForm({ batch, names, today, onDone }: { batch?: BatchRow; names: BatchNames; today: string; onDone?: () => void }) {
  const t = useTranslations('work.batch');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const order = [...(batch?.coordinators ?? [])].sort((a, b) => a.sort - b.sort).map((c) => c.member_id);
  const people = names.people.map((p) => ({ id: p.memberId, name: p.name, active: p.active }));
  return (
    <Form
      error={error}
      onSubmit={(v) => save(
        () => saveBatchAction({ ...v, id: batch?.id, coordinators: [v.c1, v.c2, v.c3].map((x) => String(x ?? '')) } as unknown as Parameters<typeof saveBatchAction>[0]),
        (id) => { toast.success(tc('saved', { name: String(v.name) })); if (onDone) onDone(); else router.push(`/program/batches/${id}`); },
      )}
    >
      <FormSection title={t('details')}>
        <FormGrid>
          <TextField name="name" label={t('name')} required maxLength={120} defaultValue={batch?.name} error={fields.name} />
          <SelectField name="branch_id" label={t('branch')} required options={activeOptions(names.branches, (x) => x.name, batch?.branch_id)} empty={tc('choose')} defaultValue={batch?.branch_id ?? ''} error={fields.branch_id} />
          <SelectField name="program_id" label={t('program')} options={activeOptions(names.programs, (x) => x.name, batch?.program_id ?? undefined)} empty={tc('choose')} defaultValue={batch?.program_id ?? ''} error={fields.program_id} />
          <TextField name="formed_on" type="date" label={t('formedOn')} required defaultValue={batch?.formed_on ?? today} error={fields.formed_on} />
          {[1, 2, 3].map((n) => (
            <SelectField key={n} name={`c${n}`} label={t('coordinatorN', { n })} required={n === 1} options={activeOptions(people, (x) => x.name, order[n - 1])} empty={tc('choose')}
              defaultValue={order[n - 1] ?? ''} error={n === 1 ? fields.coordinators : undefined} />
          ))}
          <TextAreaField name="description" label={t('description')} rows={2} maxLength={2000} defaultValue={batch?.description ?? ''} error={fields.description} wide />
        </FormGrid>
      </FormSection>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="destructive" onClick={() => (onDone ? onDone() : router.back())}>{tc('cancel')}</Button>
        <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
      </div>
    </Form>
  );
}

/** The top of a batch's page, with "Close Batch" or "Open again". */
export function BatchHead({ batch, names, today, canEdit }: { batch: BatchRow; names: BatchNames; today: string; canEdit: boolean }) {
  const t = useTranslations('work.batch');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState(false);
  const [closing, setClosing] = useState(false);
  const { pending, run } = useQuickSave();
  const people = [...batch.coordinators].sort((a, b) => a.sort - b.sort).map((c) => names.people.find((p) => p.memberId === c.member_id)?.name).filter(Boolean).join(', ');
  if (editing) return <Card><CardBar>{batch.name}</CardBar><BatchForm batch={batch} names={names} today={today} onDone={() => setEditing(false)} /></Card>;
  return (
    <Card>
      <CardBar>
        {batch.name}
        {canEdit && (
          <span className="flex gap-2">
            {!batch.closed_on && <Button size="sm" variant="quiet" onClick={() => setEditing(true)}><PencilIcon aria-hidden /> {t('edit')}</Button>}
            {batch.closed_on
              ? <Button size="sm" variant="quiet" disabled={pending} onClick={() => run(() => closeBatchAction({ id: batch.id, closed_on: null, close_note: null }), () => toast.success(t('reopened')))}>{t('reopen')}</Button>
              : <Button size="sm" variant="quiet" onClick={() => setClosing(true)}>{t('close')}</Button>}
          </span>
        )}
      </CardBar>
      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
        {[
          [t('branch'), names.branches.find((x) => x.id === batch.branch_id)?.name],
          [t('program'), names.programs.find((x) => x.id === batch.program_id)?.name],
          [t('formedOn'), formatDate(batch.formed_on, locale)],
          [t('coordinators'), people],
          [t('state'), batch.closed_on ? t('closedOn', { date: formatDate(batch.closed_on, locale) }) : t('open')],
          [t('closeNote'), batch.close_note],
          [t('description'), batch.description],
        ].filter(([, v]) => v).map(([k, v]) => (
          <div key={k as string} className="flex gap-2"><dt className="text-muted-foreground">{k}:</dt><dd className="whitespace-pre-line">{v}</dd></div>
        ))}
      </dl>
      {closing && <CloseDialog batch={batch} today={today} onClose={() => setClosing(false)} />}
    </Card>
  );
}

function CloseDialog({ batch, today, onClose }: { batch: BatchRow; today: string; onClose: () => void }) {
  const t = useTranslations('work.batch');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={t('close')} intro={t('closeIntro')} onClose={onClose} pending={pending} error={error} submitLabel={t('close')}
      onSubmit={(v) => save(() => closeBatchAction({ id: batch.id, closed_on: String(v.closed_on), close_note: String(v.close_note ?? '') }), () => { toast.success(t('closed')); onClose(); })}
    >
      <FormGrid narrow>
        <TextField name="closed_on" type="date" label={t('closeDate')} required defaultValue={today} min={batch.formed_on} error={fields.closed_on} />
        <TextAreaField name="close_note" label={t('closeNote')} rows={3} maxLength={1000} error={fields.close_note} wide />
      </FormGrid>
    </FormDialog>
  );
}

export function MemberList({ batch, members, canEdit, today }: { batch: BatchRow; members: MemberRow[]; canEdit: boolean; today: string }) {
  const t = useTranslations('work.batch');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const { pending, run } = useQuickSave();
  const open = canEdit && !batch.closed_on;
  return (
    <Card>
      <CardBar>
        {t('membersTitle', { n: members.filter((m) => !m.left_on).length })}
        {open && <Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('addMember')}</Button>}
      </CardBar>
      <PlainTable
        caption={t('members')} empty={t('noMembers')}
        headers={[t('beneficiary'), t('fileNo'), t('joinedOn'), t('leftOn'), t('outcome'), ...(canEdit ? [tc('actions')] : [])]}
        rows={members.map((m) => ({
          key: m.id,
          cells: [
            m.beneficiary ? <Link key="n" href={`/program/beneficiaries/${m.beneficiary.id}`}>{m.beneficiary.name}</Link> : '—', m.beneficiary?.file_no ?? '',
            formatDate(m.joined_on, locale), m.left_on ? formatDate(m.left_on, locale) : '', m.outcome ?? '',
            ...(canEdit ? [
              <div key="a" className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setEditing(m)} aria-label={tc('editNamed', { name: m.beneficiary?.name ?? '' })}><PencilIcon aria-hidden /></Button>
                {open && (
                  <Button size="sm" variant="ghost" disabled={pending} aria-label={t('removeNamed', { name: m.beneficiary?.name ?? '' })}
                    onClick={() => window.confirm(t('removeAsk')) && run(() => removeMemberAction({ id: m.id }), () => toast.success(t('removed')))}>
                    <Trash2Icon aria-hidden />
                  </Button>
                )}
              </div>,
            ] : []),
          ],
        }))}
      />
      {adding && <AddMember batchId={batch.id} today={today} formedOn={batch.formed_on} onClose={() => setAdding(false)} />}
      {editing && <EditMember member={editing} closed={!!batch.closed_on} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function AddMember({ batchId, today, formedOn, onClose }: { batchId: string; today: string; formedOn: string; onClose: () => void }) {
  const t = useTranslations('work.batch');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={t('addMember')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => addMemberAction({ batch_id: batchId, who: String(v.who ?? ''), joined_on: String(v.joined_on) }), () => { toast.success(t('added')); onClose(); })}
    >
      <FormGrid narrow>
        <WhoPicker batches={[]} allowBatch={false} error={fields.who} />
        <TextField name="joined_on" type="date" label={t('joinedOn')} required defaultValue={today < formedOn ? formedOn : today} error={fields.joined_on} />
      </FormGrid>
    </FormDialog>
  );
}

function EditMember({ member, closed, onClose }: { member: MemberRow; closed: boolean; onClose: () => void }) {
  const t = useTranslations('work.batch');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={member.beneficiary?.name ?? ''} intro={closed ? t('closedMemberIntro') : undefined} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      // In a closed batch only the outcome can still be written down; the dates stay as they were.
      onSubmit={(v) => save(() => saveMemberAction({
        id: member.id, joined_on: closed ? member.joined_on : String(v.joined_on), left_on: closed ? (member.left_on ?? '') : String(v.left_on ?? ''), outcome: String(v.outcome ?? ''),
      }), () => { toast.success(tc('savedShort')); onClose(); })}
    >
      <FormGrid narrow>
        <TextField name="joined_on" type="date" label={t('joinedOn')} required defaultValue={member.joined_on} disabled={closed} error={fields.joined_on} />
        <TextField name="left_on" type="date" label={t('leftOn')} defaultValue={member.left_on ?? ''} min={member.joined_on} disabled={closed} error={fields.left_on} />
        <TextField name="outcome" label={t('outcome')} maxLength={500} defaultValue={member.outcome ?? ''} error={fields.outcome} />
      </FormGrid>
    </FormDialog>
  );
}
