'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FileIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FileUpload } from '@/components/patterns/FileUpload';
import type { StoredFile } from '@/components/patterns/FileField';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { isRenewed, registrationState } from '@/lib/governance/status';
import { addDays } from '@/lib/hr/calendar';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { deleteRegistrationAction, saveRegistrationAction } from '../actions';
import type { Registration } from '../queries';

type Open = { row?: Registration; renew?: Registration };

export function RegistrationList({ rows, types, today, canEdit }: { rows: Registration[]; types: ListValue[]; today: string; canEdit: boolean }) {
  const t = useTranslations('gov.reg');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<Open | null>(null);
  const { pending, run } = useQuickSave();
  const type = (r: Registration) => types.find((x) => x.id === r.type_id)?.label ?? '';
  const badge = (r: Registration) => {
    if (isRenewed(r, rows)) return <Badge tone="neutral">{t('states.renewed')}</Badge>;
    const s = registrationState(today, r.valid_to);
    return <Badge tone={s === 'expired' ? 'bad' : s === 'soon' ? 'warn' : 'ok'}>{t(`states.${s}`)}</Badge>;
  };
  const sorted = [...rows].sort((a, b) => types.findIndex((x) => x.id === a.type_id) - types.findIndex((x) => x.id === b.type_id) || b.valid_from.localeCompare(a.valid_from));
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen({})}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <PlainTable caption={t('title')} empty={t('none')} headers={[t('type'), t('number'), t('from'), t('to'), tc('status'), t('remarks'), tc('actions')]}
        rows={sorted.map((r) => ({
          key: r.id,
          cells: [
            <span key="t" className="font-medium">{type(r)}</span>, r.number, formatDate(r.valid_from, locale), r.valid_to ? formatDate(r.valid_to, locale) : t('noEnd'), badge(r), r.remarks,
            <div key="a" className="flex gap-1">
              {r.file_id && <Button asChild variant="ghost" size="sm"><a href={`/api/files/${r.file_id}`} target="_blank" rel="noreferrer" aria-label={t('openNamed', { name: type(r) })}><FileIcon aria-hidden /></a></Button>}
              {canEdit && r.valid_to && !isRenewed(r, rows) && <Button variant="ghost" size="sm" onClick={() => setOpen({ renew: r })} aria-label={t('renewNamed', { name: type(r) })}><RefreshCwIcon aria-hidden /></Button>}
              {canEdit && <Button variant="ghost" size="sm" onClick={() => setOpen({ row: r })} aria-label={tc('editNamed', { name: type(r) })}><PencilIcon aria-hidden /></Button>}
              {canEdit && <Button variant="ghost" size="sm" disabled={pending} aria-label={t('deleteNamed', { name: type(r) })} onClick={() => window.confirm(t('deleteAsk', { name: `${type(r)} ${r.number}` })) && run(() => deleteRegistrationAction({ id: r.id }), () => toast.success(t('deleted')))}><Trash2Icon aria-hidden /></Button>}
            </div>,
          ],
        }))} />
      {open && <RegistrationDialog {...open} types={types} today={today} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function RegistrationDialog({ row, renew, types, today, onClose }: Open & { types: ListValue[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.reg');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [file, setFile] = useState<StoredFile | null>(row?.file_id ? { id: row.file_id, name: row.file?.name ?? t('certificate') } : null);
  const [busy, setBusy] = useState(false);
  const label = (id?: string) => types.find((x) => x.id === id)?.label ?? '';
  const start = renew?.valid_to ? addDays(renew.valid_to, 1) : today;
  return (
    <FormDialog title={row ? tc('editNamed', { name: label(row.type_id) }) : renew ? t('renewNamed', { name: label(renew.type_id) }) : t('add')} intro={renew ? t('renewIntro') : undefined} onClose={onClose} pending={pending || busy} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveRegistrationAction({ ...v, id: row?.id, file_id: file?.id ?? '' }), () => { toast.success(tc('saved', { name: label(String(v.type_id)) })); onClose(); })}>
      <FormGrid narrow>
        <SelectField name="type_id" label={t('type')} required empty={tc('choose')} options={activeOptions(types, (x) => x.label, row?.type_id ?? renew?.type_id)} defaultValue={row?.type_id ?? renew?.type_id ?? ''} error={fields.type_id} />
        <TextField name="number" label={t('number')} required maxLength={80} defaultValue={row?.number ?? renew?.number} error={fields.number} />
        <TextField name="valid_from" type="date" label={t('from')} required defaultValue={row?.valid_from ?? start} error={fields.valid_from} />
        <TextField name="valid_to" type="date" label={t('to')} hint={t('toHint')} defaultValue={row?.valid_to ?? ''} error={fields.valid_to} />
        <FileUpload label={t('certificate')} value={file} onChange={setFile} onBusy={setBusy} error={fields.file_id} />
        <TextAreaField name="remarks" label={t('remarks')} wide rows={2} maxLength={1000} defaultValue={row?.remarks ?? ''} error={fields.remarks} />
      </FormGrid>
    </FormDialog>
  );
}
