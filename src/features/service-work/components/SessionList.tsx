'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, selectClass, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { saveSessionAction, setSessionStatusAction } from '../actions';
import type { ServiceChoices, SessionRow } from '../queries';
import { WhoCell } from './WorkLists';
import { WhoPicker } from './WhoPicker';

type Props = { rows: SessionRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: ServiceChoices; canAdd: boolean; today: string; myProvider: string | null };

const hhmm = (t: string) => t.slice(0, 5);

export function SessionList({ choices, canAdd, today, myProvider, ...table }: Props) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<SessionRow | 'new' | null>(null);
  const { pending, run } = useQuickSave();
  const { session_type: types, session_status: statuses } = choices.lists;
  const name = <T extends { id: string; name?: string; label?: string }>(list: T[], id: string) => { const x = list.find((i) => i.id === id); return x?.label ?? x?.name ?? ''; };
  const tone = (id: string) => { const b = statuses.find((s) => s.id === id)?.behaviour; return b === 'held' ? 'ok' : b === 'missed' ? 'bad' : 'warn'; };
  const toggle = (id: string) => setTicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const columns: Column<SessionRow>[] = [
    ...(canAdd ? [{ key: 'tick', label: t('choose'), locked: true, cell: (s: SessionRow) => (
      <input type="checkbox" className="size-4 accent-primary" checked={ticked.has(s.id)} onChange={() => toggle(s.id)} aria-label={t('tickSession', { date: formatDate(s.session_on, locale) })} />
    ) }] : []),
    { key: 'name', label: t('name'), cell: (s) => <WhoCell row={s} />, locked: true },
    { key: 'service', label: t('service'), cell: (s) => name(choices.services, s.service_id) },
    { key: 'session_on', label: t('sessionDate'), cell: (s) => `${formatDate(s.session_on, locale)}, ${new Date(`${s.session_on}T00:00:00`).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short' })}`, sortable: true },
    { key: 'time', label: t('time'), cell: (s) => `${hhmm(s.starts_at)}–${hhmm(s.ends_at)}` },
    { key: 'type', label: t('sessionType'), cell: (s) => name(types, s.type_id) },
    { key: 'provider', label: t('sessionProvider'), cell: (s) => name(choices.providers, s.provider_id) },
    { key: 'status', label: t('status'), cell: (s) => <Badge tone={tone(s.status_id)}>{name(statuses, s.status_id)}</Badge> },
    ...(canAdd ? [{ key: 'edit', label: tc('actions'), locked: true, cell: (s: SessionRow) => <Button size="sm" variant="ghost" onClick={() => setEditing(s)} aria-label={t('editSession')}><PencilIcon aria-hidden /></Button> }] : []),
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(s) => s.id} viewKey="service-sessions" empty={t('noSessions')}
        mobileTitle={(s) => `${s.beneficiary?.name ?? s.batch?.name ?? ''}`} mobileSubtitle={(s) => `${formatDate(s.session_on, locale)} ${hhmm(s.starts_at)} · ${name(statuses, s.status_id)}`}
        toolbar={canAdd && <Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addSession')}</Button>}
      />
      {canAdd && (
        <Card>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-56 flex-col gap-1.5 text-sm font-medium">
              {t('changeStatus')}
              <select className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">{tc('choose')}</option>
                {statuses.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <Button disabled={pending || !status || !ticked.size}
              onClick={() => run(() => setSessionStatusAction({ ids: [...ticked], status_id: status }), (n) => { toast.success(t('statusChanged', { n })); setTicked(new Set()); })}>
              {t('saveStatus', { n: ticked.size })}
            </Button>
          </div>
        </Card>
      )}
      {editing && <SessionDialog session={editing === 'new' ? undefined : editing} choices={choices} today={today} myProvider={myProvider} onClose={() => setEditing(null)} />}
    </>
  );
}

function SessionDialog({ session, choices, today, myProvider, onClose }: { session?: SessionRow; choices: ServiceChoices; today: string; myProvider: string | null; onClose: () => void }) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const planned = choices.lists.session_status.find((s) => s.active && s.behaviour === 'planned')?.id;
  const fixed = session && (session.beneficiary
    ? { kind: 'beneficiary' as const, id: session.beneficiary.id, name: session.beneficiary.name, branch_id: '' }
    : { kind: 'batch' as const, id: session.batch!.id, name: session.batch!.name, branch_id: '' });
  return (
    <FormDialog
      title={session ? t('editSession') : t('addSession')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveSessionAction({ ...v, id: session?.id } as Parameters<typeof saveSessionAction>[0]), () => { toast.success(tc('savedShort')); onClose(); })}
    >
      <FormGrid narrow>
        <WhoPicker fixed={fixed} batches={choices.batches} error={fields.who} />
        <SelectField name="service_id" label={t('service')} required options={activeOptions(choices.services, (x) => x.name, session?.service_id)} empty={tc('choose')} defaultValue={session?.service_id ?? ''} error={fields.service_id} />
        <TextField name="session_on" type="date" label={t('sessionDate')} required defaultValue={session?.session_on ?? today} error={fields.session_on} />
        <TextField name="starts_at" type="time" label={t('startTime')} required defaultValue={session ? hhmm(session.starts_at) : ''} error={fields.starts_at} />
        <TextField name="ends_at" type="time" label={t('endTime')} required defaultValue={session ? hhmm(session.ends_at) : ''} error={fields.ends_at} />
        <SelectField name="type_id" label={t('sessionType')} required options={activeOptions(choices.lists.session_type, (x) => x.label, session?.type_id)} empty={tc('choose')} defaultValue={session?.type_id ?? ''} error={fields.type_id} />
        <SelectField name="provider_id" label={t('sessionProvider')} required options={activeOptions(choices.providers, (x) => x.name, session?.provider_id)} empty={tc('choose')} defaultValue={session?.provider_id ?? myProvider ?? ''} error={fields.provider_id} />
        <SelectField name="status_id" label={t('status')} required options={activeOptions(choices.lists.session_status, (x) => x.label, session?.status_id)} empty={tc('choose')} defaultValue={session?.status_id ?? planned ?? ''} error={fields.status_id} />
        <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={1000} defaultValue={session?.remarks ?? ''} error={fields.remarks} wide />
      </FormGrid>
    </FormDialog>
  );
}
