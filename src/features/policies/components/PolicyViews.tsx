'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FileIcon, PencilIcon, PlusIcon, UsersIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FileUpload } from '@/components/patterns/FileUpload';
import type { StoredFile } from '@/components/patterns/FileField';
import { CheckField, FieldError, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import type { BoardName } from '@/features/board/queries';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { acceptPolicyAction, policyPeopleAction, saveDeclarationsAction, savePolicyAction } from '../actions';
import type { MyPolicy, PolicyPerson, PolicyRow } from '../queries';
import { APPLIES_TO } from '../schema';

export function PolicyList({ rows, categories, board, today, canEdit }: { rows: PolicyRow[]; categories: ListValue[]; board: BoardName[]; today: string; canEdit: boolean }) {
  const t = useTranslations('gov.pol');
  const tc = useTranslations('admin');
  const te = useTranslations('admin.errors');
  const locale = useLocale() as Locale;
  const [edit, setEdit] = useState<PolicyRow | 'new' | null>(null);
  const [signing, setSigning] = useState<{ row: PolicyRow; people: PolicyPerson[] } | null>(null);
  async function show(row: PolicyRow) {
    const res = await policyPeopleAction({ id: row.id });
    if (res.ok) setSigning({ row, people: res.data });
    else toast.error(te(res.error));
  }
  const state = (p: PolicyRow) => (!p.active ? <Badge tone="neutral">{t('old')}</Badge> : <Badge tone={p.review_on < today ? 'bad' : 'ok'}>{p.review_on < today ? t('reviewDue') : t('upToDate')}</Badge>);
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <PlainTable caption={t('title')} empty={t('none')} headers={[t('name'), t('category'), t('version'), t('applies'), t('review'), t('signedBy'), tc('status'), tc('actions')]}
        rows={rows.map((p) => ({
          key: p.id,
          cells: [
            <span key="t" className="font-medium">{p.title}</span>, categories.find((c) => c.id === p.category_id)?.label, p.version, t(`for.${p.applies_to}`), formatDate(p.review_on, locale),
            p.active && p.collect_declarations ? t('signedOf', { n: p.accepted, all: p.expected }) : t('notNeeded'), state(p),
            <div key="a" className="flex gap-1">
              {p.file_id && <Button asChild variant="ghost" size="sm"><a href={`/api/files/${p.file_id}`} target="_blank" rel="noreferrer" aria-label={t('openNamed', { name: p.title })}><FileIcon aria-hidden /></a></Button>}
              {p.active && p.collect_declarations && <Button variant="ghost" size="sm" onClick={() => show(p)} aria-label={t('peopleNamed', { name: p.title })}><UsersIcon aria-hidden /></Button>}
              {canEdit && <Button variant="ghost" size="sm" onClick={() => setEdit(p)} aria-label={tc('editNamed', { name: p.title })}><PencilIcon aria-hidden /></Button>}
            </div>,
          ],
        }))} />
      {edit && <PolicyDialog row={edit === 'new' ? undefined : edit} categories={categories} board={board} today={today} onClose={() => setEdit(null)} />}
      {signing && <PeopleDialog {...signing} today={today} canEdit={canEdit} onClose={() => setSigning(null)} />}
    </Card>
  );
}

function PolicyDialog({ row, categories, board, today, onClose }: { row?: PolicyRow; categories: ListValue[]; board: BoardName[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.pol');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [file, setFile] = useState<StoredFile | null>(row?.file_id ? { id: row.file_id, name: row.file?.name ?? t('file') } : null);
  const [busy, setBusy] = useState(false);
  const [applies, setApplies] = useState(row?.applies_to ?? 'everyone');
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.title }) : t('add')} intro={row?.accepted ? t('versionIntro', { n: row.accepted }) : undefined} onClose={onClose} pending={pending || busy} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => savePolicyAction({ ...v, id: row?.id, file_id: file?.id ?? '' }), () => { toast.success(tc('saved', { name: String(v.title) })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="title" label={t('name')} required maxLength={160} defaultValue={row?.title} error={fields.title} />
        <SelectField name="category_id" label={t('category')} required empty={tc('choose')} options={activeOptions(categories, (c) => c.label, row?.category_id)} defaultValue={row?.category_id ?? ''} error={fields.category_id} />
        <TextField name="version" label={t('version')} required maxLength={20} defaultValue={row?.version ?? '1.0'} error={fields.version} />
        <SelectField name="applies_to" label={t('applies')} required options={APPLIES_TO.map((k) => ({ value: k, label: t(`for.${k}`) }))} value={applies} onChange={(e) => setApplies(e.target.value)} error={fields.applies_to} />
        <TextField name="approved_on" type="date" label={t('approvedOn')} max={today} defaultValue={row?.approved_on ?? ''} error={fields.approved_on} />
        <SelectField name="approved_by" label={t('approvedBy')} empty={tc('choose')} options={activeOptions(board, (b) => b.name, row?.approved_by)} defaultValue={row?.approved_by ?? ''} error={fields.approved_by} />
        <TextField name="review_on" type="date" label={t('review')} hint={t('reviewHint')} required defaultValue={row?.review_on ?? `${Number(today.slice(0, 4)) + 1}${today.slice(4) === '-02-29' ? '-02-28' : today.slice(4)}`} error={fields.review_on} />
        <FileUpload label={t('file')} value={file} onChange={setFile} onBusy={setBusy} error={fields.file_id} />
        <TextAreaField name="summary" label={t('summary')} hint={t('summaryHint')} wide rows={3} maxLength={5000} defaultValue={row?.summary ?? ''} error={fields.summary} />
      </FormGrid>
      {applies !== 'volunteers' && <CheckField name="collect_declarations" label={t('collect')} hint={t('collectHint')} defaultChecked={row?.collect_declarations} />}
      <CheckField name="active" label={t('inUse')} defaultChecked={row?.active ?? true} />
    </FormDialog>
  );
}

function PeopleDialog({ row, people, today, canEdit, onClose }: { row: PolicyRow; people: PolicyPerson[]; today: string; canEdit: boolean; onClose: () => void }) {
  const t = useTranslations('gov.pol');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save } = useSave();
  const board = people.filter((p) => p.board_member_id);
  const staff = people.filter((p) => p.member_id);
  const [ticked, setTicked] = useState(() => new Set(board.filter((p) => p.accepted_on).map((p) => p.board_member_id!)));
  const changeable = canEdit && board.length > 0;
  return (
    <FormDialog title={t('peopleNamed', { name: row.title })} intro={t('peopleIntro', { version: row.version })} onClose={onClose} pending={pending} error={error} submitLabel={changeable ? tc('save') : tc('close')}
      onSubmit={(v) => (changeable ? save(() => saveDeclarationsAction({ id: row.id, board: [...ticked], on: v.on }), () => { toast.success(t('declared')); onClose(); }) : onClose())}>
      {board.length > 0 && (
        <fieldset className="flex flex-col">
          <legend className="mb-1 text-sm font-semibold">{t('boardPeople')}</legend>
          {board.map((p) => (
            <label key={p.board_member_id} className="flex min-h-11 items-center gap-3 text-sm">
              <Checkbox disabled={!canEdit} checked={ticked.has(p.board_member_id!)} onCheckedChange={(v) => setTicked((s) => { const n = new Set(s); if (v === true) n.add(p.board_member_id!); else n.delete(p.board_member_id!); return n; })} />
              <span>{p.name}{p.accepted_on && <span className="ml-1.5 text-muted-foreground">{formatDate(p.accepted_on, locale)}</span>}</span>
            </label>
          ))}
          <FieldError code={fields.board} />
        </fieldset>
      )}
      {changeable && <FormGrid narrow><TextField name="on" type="date" label={t('signedOn')} hint={t('signedOnHint')} required max={today} defaultValue={today} error={fields.on} /></FormGrid>}
      {staff.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold">{t('staffPeople')}</h3>
          <p className="text-sm text-muted-foreground">{t('staffHint')}</p>
          <ul className="mt-2 flex max-h-60 flex-col gap-1.5 overflow-y-auto text-sm">{staff.map((p) => <li key={p.member_id} className="flex items-center justify-between gap-3">{p.name}<Badge tone={p.accepted_on ? 'ok' : 'warn'}>{p.accepted_on ? formatDate(p.accepted_on, locale) : t('waiting')}</Badge></li>)}</ul>
        </div>
      )}
    </FormDialog>
  );
}

/** What the signed-in person should read and accept. */
export function MyPolicies({ rows }: { rows: MyPolicy[] }) {
  const t = useTranslations('gov.mine');
  const locale = useLocale() as Locale;
  const { pending, run } = useQuickSave();
  if (!rows.length) return <Card><p className="text-sm">{t('none')}</p></Card>;
  return (
    <div className="flex flex-col gap-3.5">
      {rows.map((p) => (
        <Card key={p.id} className="space-y-3">
          <CardBar>{p.title}{p.collect_declarations && <Badge tone={p.accepted_on ? 'ok' : 'warn'}>{p.accepted_on ? t('acceptedOn', { date: formatDate(p.accepted_on, locale) }) : t('toAccept')}</Badge>}</CardBar>
          <p className="text-sm text-muted-foreground">{t('version', { version: p.version })}{p.approved_on && `, ${t('approved', { date: formatDate(p.approved_on, locale) })}`}</p>
          {p.summary && <p className="max-w-4xl whitespace-pre-line text-sm">{p.summary}</p>}
          <div className="flex flex-wrap items-center gap-2">
            {p.file_id && <Button asChild variant="quiet"><a href={`/api/files/${p.file_id}`} target="_blank" rel="noreferrer" className="no-underline"><FileIcon aria-hidden /> {t('open')}</a></Button>}
            {p.collect_declarations && !p.accepted_on && <Button disabled={pending} onClick={() => run(() => acceptPolicyAction({ id: p.id, version: p.version }), () => toast.success(t('thanks')))}>{t('accept')}</Button>}
          </div>
        </Card>
      ))}
    </div>
  );
}
