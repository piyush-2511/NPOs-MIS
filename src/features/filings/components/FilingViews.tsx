'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckIcon, FileIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { FileUpload } from '@/components/patterns/FileUpload';
import type { StoredFile } from '@/components/patterns/FileField';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { activeOptions } from '@/lib/forms/options';
import { filingState } from '@/lib/governance/status';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { deleteFilingAction, exportFilingsAction, markFiledAction, saveFilingAction } from '../actions';
import type { Filing } from '../queries';
import { FILING_STATUS } from '../schema';

type User = { memberId: string; name: string; active: boolean };
type Props = { rows: Filing[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; types: ListValue[]; people: User[]; today: string; canEdit: boolean };

export function FilingList({ types, people, today, canEdit, ...table }: Props) {
  const t = useTranslations('gov.fil');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const sp = useSearchParams();
  const [edit, setEdit] = useState<Filing | 'new' | null>(null);
  const [file, setFile] = useState<Filing | null>(null);
  const { pending, run } = useQuickSave();
  const type = (f: Filing) => types.find((x) => x.id === f.type_id)?.label ?? '';
  const name = (f: Filing) => `${type(f)}, ${f.period}`;
  const badge = (f: Filing) => { const s = filingState(today, f.status, f.due_on); return <Badge tone={s === 'filed' ? 'ok' : s === 'overdue' ? 'bad' : s === 'in_progress' ? 'info' : 'warn'}>{t(`states.${s}`)}</Badge>; };
  const columns: Column<Filing>[] = [
    { key: 'type', label: t('type'), cell: (f) => <span className="font-medium">{type(f)}</span>, locked: true }, { key: 'period', label: t('period'), cell: (f) => f.period, sortable: true }, { key: 'due_on', label: t('due'), cell: (f) => formatDate(f.due_on, locale), sortable: true },
    { key: 'owner', label: t('owner'), cell: (f) => people.find((p) => p.memberId === f.owner_id)?.name ?? '' }, { key: 'status', label: t('status'), cell: badge }, { key: 'filed', label: t('filedOn'), cell: (f) => (f.filed_on ? formatDate(f.filed_on, locale) : '') }, { key: 'ack', label: t('ack'), cell: (f) => f.acknowledgement ?? '' },
    { key: 'actions', label: tc('actions'), locked: true, cell: (f) => (
      <div className="flex gap-1">
        {canEdit && f.status !== 'filed' && <Button size="sm" variant="quiet" onClick={() => setFile(f)}><CheckIcon aria-hidden /> {t('mark')}</Button>}
        {f.file_id && <Button asChild variant="ghost" size="sm"><a href={`/api/files/${f.file_id}`} target="_blank" rel="noreferrer" aria-label={t('openNamed', { name: name(f) })}><FileIcon aria-hidden /></a></Button>}
        {canEdit && <Button variant="ghost" size="sm" onClick={() => setEdit(f)} aria-label={tc('editNamed', { name: name(f) })}><PencilIcon aria-hidden /></Button>}
        {canEdit && f.status !== 'filed' && <Button variant="ghost" size="sm" disabled={pending} aria-label={t('deleteNamed', { name: name(f) })} onClick={() => window.confirm(t('deleteAsk', { name: name(f) })) && run(() => deleteFilingAction({ id: f.id }), () => toast.success(t('deleted')))}><Trash2Icon aria-hidden /></Button>}
      </div>
    ) },
  ];
  return (
    <>
      <DataTable {...table} columns={columns} rowKey={(f) => f.id} viewKey="filings" mobileTitle={(f) => <span className="flex flex-wrap items-center gap-2">{type(f)} {badge(f)}</span>} mobileSubtitle={(f) => `${f.period} · ${formatDate(f.due_on, locale)}`} empty={t('none')}
        toolbar={<><DownloadButton label={t('excel')} make={() => exportFilingsAction({ query: sp.toString() })} />{canEdit && <Button onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</>} />
      {edit && <FilingDialog row={edit === 'new' ? undefined : edit} types={types} people={people} today={today} onClose={() => setEdit(null)} />}
      {file && <FiledDialog row={file} title={t('markNamed', { name: name(file) })} today={today} onClose={() => setFile(null)} />}
    </>
  );
}

function FilingDialog({ row, types, people, today, onClose }: { row?: Filing; types: ListValue[]; people: User[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.fil');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [status, setStatus] = useState(row?.status ?? 'pending');
  const [file, setFile] = useState<StoredFile | null>(row?.file_id ? { id: row.file_id, name: row.file?.name ?? t('file') } : null);
  const [busy, setBusy] = useState(false);
  const label = (id: string) => types.find((x) => x.id === id)?.label ?? '';
  return (
    <FormDialog title={row ? tc('editNamed', { name: label(row.type_id) }) : t('add')} intro={t('ca')} onClose={onClose} pending={pending || busy} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveFilingAction({ ...v, id: row?.id, file_id: file?.id ?? '' }), () => { toast.success(tc('saved', { name: label(String(v.type_id)) })); onClose(); })}>
      <FormGrid narrow>
        <SelectField name="type_id" label={t('type')} required empty={tc('choose')} options={activeOptions(types, (x) => x.label, row?.type_id)} defaultValue={row?.type_id ?? ''} error={fields.type_id} />
        <TextField name="period" label={t('period')} hint={t('periodHint')} required maxLength={60} defaultValue={row?.period} error={fields.period} />
        <TextField name="due_on" type="date" label={t('due')} required defaultValue={row?.due_on} error={fields.due_on} />
        <SelectField name="owner_id" label={t('owner')} hint={t('ownerHint')} required empty={tc('choose')} options={people.filter((p) => p.active || p.memberId === row?.owner_id).map((p) => ({ value: p.memberId, label: p.name }))} defaultValue={row?.owner_id ?? ''} error={fields.owner_id} />
        <SelectField name="status" label={t('status')} required options={FILING_STATUS.map((s) => ({ value: s, label: t(`states.${s}`) }))} value={status} onChange={(e) => setStatus(e.target.value)} error={fields.status} />
        {status === 'filed' && <TextField name="filed_on" type="date" label={t('filedOn')} required max={today} defaultValue={row?.filed_on ?? ''} error={fields.filed_on} />}
        {status === 'filed' && <TextField name="acknowledgement" label={t('ack')} maxLength={120} defaultValue={row?.acknowledgement ?? ''} error={fields.acknowledgement} />}
        <FileUpload label={t('file')} value={file} onChange={setFile} onBusy={setBusy} error={fields.file_id} />
        <TextAreaField name="remarks" label={t('remarks')} wide rows={2} maxLength={1000} defaultValue={row?.remarks ?? ''} error={fields.remarks} />
      </FormGrid>
    </FormDialog>
  );
}

function FiledDialog({ row, title, today, onClose }: { row: Filing; title: string; today: string; onClose: () => void }) {
  const t = useTranslations('gov.fil');
  const { pending, error, fields, save } = useSave();
  const [file, setFile] = useState<StoredFile | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <FormDialog title={title} onClose={onClose} pending={pending || busy} error={error} submitLabel={t('mark')} onSubmit={(v) => save(() => markFiledAction({ ...v, id: row.id, file_id: file?.id ?? '' }), () => { toast.success(t('marked')); onClose(); })}>
      <FormGrid narrow>
        <TextField name="filed_on" type="date" label={t('filedOn')} required max={today} defaultValue={today} error={fields.filed_on} />
        <TextField name="acknowledgement" label={t('ack')} required maxLength={120} error={fields.acknowledgement} />
        <FileUpload label={t('file')} value={file} onChange={setFile} onBusy={setBusy} error={fields.file_id} />
      </FormGrid>
    </FormDialog>
  );
}
