'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FlexSectionFields } from '@/components/patterns/FlexFields';
import { Form, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readFlex, showFlex, type FlexSection } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import {
  deleteEntryAction, giveConsentAction, joinProgramAction, leaveProgramAction, saveBankAction, saveEntryAction, trashBeneficiaryAction, withdrawConsentAction,
} from '../actions';
import type { Entry } from '../queries';

/** A tab filled in once, such as Demographics. */
export function SingleTab({ beneficiaryId, section, entry, canEdit }: { beneficiaryId: string; section: FlexSection; entry?: Entry; canEdit: boolean }) {
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <CardBar>{section.name}</CardBar>
      <Form
        error={error}
        onSubmit={(_, fd) => save(() => saveEntryAction({ beneficiary_id: beneficiaryId, section_id: section.id, values: readFlex(section.fields, fd) }), () => toast.success(tc('saved', { name: section.name })))}
      >
        <fieldset disabled={!canEdit} className="contents">
          <FlexSectionFields fields={section.fields} values={entry?.data ?? {}} errors={fields} onBusy={setBusy} />
        </fieldset>
        {canEdit && <div className="flex justify-end"><Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('save')}</Button></div>}
      </Form>
    </Card>
  );
}

/** A tab with many rows, such as Family Members. The table shows the fields marked "show in list", or the first five. */
export function ListTab({ beneficiaryId, section, entries, canEdit }: { beneficiaryId: string; section: FlexSection; entries: Entry[]; canEdit: boolean }) {
  const t = useTranslations('work.ben');
  const tw = useTranslations('work');
  const tc = useTranslations('admin');
  const [editing, setEditing] = useState<Entry | 'new' | null>(null);
  const { pending: removing, run } = useQuickSave();
  const marked = section.fields.filter((f) => f.showInList);
  const columns = (marked.length ? marked : section.fields).slice(0, 6);
  return (
    <Card>
      <CardBar>
        {section.name}
        {canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addRow')}</Button>}
      </CardBar>
      <PlainTable
        caption={section.name} empty={t('noRows')}
        headers={[...columns.map((f) => f.label), ...(canEdit ? [tc('actions')] : [])]}
        rows={entries.map((e) => ({
          key: e.id,
          cells: [
            ...columns.map((f) => (f.type === 'file' && e.data[f.key]
              ? <a key={f.id} href={`/api/files/${String(e.data[f.key])}`} target="_blank" rel="noreferrer">{tw('form.savedFile')}</a>
              : showFlex(f, e.data[f.key], tw('yes'), tw('no')))),
            ...(canEdit ? [
              <div key="a" className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(e)} aria-label={t('editRow')}><PencilIcon aria-hidden /></Button>
                <Button variant="ghost" size="sm" disabled={removing} aria-label={t('deleteRow')}
                  onClick={() => window.confirm(t('deleteRowAsk')) && run(() => deleteEntryAction({ id: e.id }), () => toast.success(t('rowDeleted')))}>
                  <Trash2Icon aria-hidden />
                </Button>
              </div>,
            ] : []),
          ],
        }))}
      />
      {editing && <RowDialog beneficiaryId={beneficiaryId} section={section} entry={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function RowDialog({ beneficiaryId, section, entry, onClose }: { beneficiaryId: string; section: FlexSection; entry?: Entry; onClose: () => void }) {
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={section.name} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(_, fd) => save(() => saveEntryAction({ beneficiary_id: beneficiaryId, section_id: section.id, entry_id: entry?.id, values: readFlex(section.fields, fd) }), () => {
        toast.success(tc('saved', { name: section.name }));
        onClose();
      })}
    >
      <FlexSectionFields fields={section.fields} values={entry?.data ?? {}} errors={fields} />
    </FormDialog>
  );
}

type ProgramLink = { id: string; program_id: string; joined_on: string; left_on: string | null; note: string | null };

export function ProgramsTab({ beneficiaryId, links, programs, canEdit, today }: {
  beneficiaryId: string; links: ProgramLink[]; programs: { id: string; name: string; active: boolean }[]; canEdit: boolean; today: string;
}) {
  const t = useTranslations('work.ben');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState<ProgramLink | null>(null);
  const name = (id: string) => programs.find((p) => p.id === id)?.name ?? '—';
  const current = new Set(links.filter((l) => !l.left_on).map((l) => l.program_id));
  return (
    <Card>
      <CardBar>{t('programs')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('joinProgram')}</Button>}</CardBar>
      <PlainTable
        caption={t('programs')} empty={t('noPrograms')}
        headers={[t('program'), t('joined'), t('left'), t('note'), ...(canEdit ? [tc('actions')] : [])]}
        rows={links.map((l) => ({
          key: l.id,
          cells: [
            name(l.program_id), formatDate(l.joined_on, locale), l.left_on ? formatDate(l.left_on, locale) : <Badge key="b" tone="ok">{t('inProgram')}</Badge>, l.note ?? '',
            ...(canEdit ? [!l.left_on && <Button key="a" size="sm" variant="ghost" onClick={() => setLeaving(l)}>{t('leaveProgram')}</Button>] : []),
          ],
        }))}
      />
      {adding && (
        <SmallDialog
          title={t('joinProgram')} submit={tc('save')} onClose={() => setAdding(false)}
          run={(v) => joinProgramAction({ beneficiary_id: beneficiaryId, program_id: v.program_id, joined_on: v.joined_on, note: v.note })}
          render={(fields) => (
            <>
              <SelectField name="program_id" label={t('program')} required options={activeOptions(programs.filter((p) => !current.has(p.id)), (p) => p.name)} empty={tc('choose')} error={fields.program_id} />
              <TextField name="joined_on" type="date" label={t('joined')} required defaultValue={today} error={fields.joined_on} />
              <TextAreaField name="note" label={t('note')} rows={2} maxLength={500} error={fields.note} wide />
            </>
          )}
        />
      )}
      {leaving && (
        <SmallDialog
          title={t('leaveProgram')} intro={name(leaving.program_id)} submit={tc('save')} onClose={() => setLeaving(null)}
          run={(v) => leaveProgramAction({ id: leaving.id, left_on: v.left_on })}
          render={(fields) => <TextField name="left_on" type="date" label={t('left')} required defaultValue={today} min={leaving.joined_on} error={fields.left_on} />}
        />
      )}
    </Card>
  );
}

/** A short form in a window that saves with one action and closes. */
export function SmallDialog({ title, intro, submit, onClose, run, render }: {
  title: string; intro?: string; submit: string; onClose: () => void;
  run: (values: Record<string, string>) => Promise<import('@/lib/actions/result').ActionResult<unknown>>;
  render: (fields: Record<string, string>) => React.ReactNode;
}) {
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={title} intro={intro} onClose={onClose} pending={pending} error={error} submitLabel={submit}
      onSubmit={(v) => save(() => run(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, String(x)]))), () => {
        toast.success(tc('savedShort'));
        onClose();
      })}
    >
      <FormGrid narrow>{render(fields)}</FormGrid>
    </FormDialog>
  );
}

type Bank = { account_holder: string; joint_holder: string | null; account_last4: string; bank_name: string; branch_name: string | null; ifsc: string | null; account_type: string | null; remarks: string | null } | null;

export function BankTab({ beneficiaryId, bank, canEdit }: { beneficiaryId: string; bank: Bank; canEdit: boolean }) {
  const t = useTranslations('work.bank');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('title')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      <Form error={error} onSubmit={(v) => save(() => saveBankAction({ beneficiary_id: beneficiaryId, ...v }), () => toast.success(tc('saved', { name: t('title') })))}>
        <fieldset disabled={!canEdit} className="contents">
          <FormGrid>
            <TextField name="account_number" label={t('number')} required={!bank} inputMode="numeric" autoComplete="off" maxLength={24}
              placeholder={bank ? `XXXXXXXX${bank.account_last4}` : undefined} hint={bank ? t('numberHint') : undefined} error={fields.account_number} />
            <TextField name="account_holder" label={t('holder')} required maxLength={120} defaultValue={bank?.account_holder} error={fields.account_holder} />
            <TextField name="joint_holder" label={t('joint')} maxLength={120} defaultValue={bank?.joint_holder ?? ''} error={fields.joint_holder} />
            <TextField name="bank_name" label={t('bank')} required maxLength={120} defaultValue={bank?.bank_name} error={fields.bank_name} />
            <TextField name="branch_name" label={t('branch')} maxLength={120} defaultValue={bank?.branch_name ?? ''} error={fields.branch_name} />
            <TextField name="ifsc" label={t('ifsc')} maxLength={11} defaultValue={bank?.ifsc ?? ''} error={fields.ifsc} />
            <SelectField name="account_type" label={t('type')} options={[{ value: 'savings', label: t('savings') }, { value: 'current', label: t('current') }]} empty={tc('choose')} defaultValue={bank?.account_type ?? ''} />
            <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={500} defaultValue={bank?.remarks ?? ''} error={fields.remarks} wide />
          </FormGrid>
        </fieldset>
        {canEdit && <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>}
      </Form>
    </Card>
  );
}

type Consent = { id: string; purpose: string; given_on: string; given_by: string; relationship: string | null; method: string; withdrawn_on: string | null; withdrawn_reason: string | null };

export function ConsentsTab({ beneficiaryId, consents, canEdit, today }: { beneficiaryId: string; consents: Consent[]; canEdit: boolean; today: string }) {
  const t = useTranslations('work.consent');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [giving, setGiving] = useState(false);
  const [withdrawing, setWithdrawing] = useState<Consent | null>(null);
  return (
    <Card>
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setGiving(true)}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      <PlainTable
        caption={t('title')} empty={t('none')}
        headers={[t('purpose'), t('givenOn'), t('givenBy'), t('method'), t('state'), ...(canEdit ? [tc('actions')] : [])]}
        rows={consents.map((c) => ({
          key: c.id,
          cells: [
            t(`purposes.${c.purpose}`), formatDate(c.given_on, locale), [c.given_by, c.relationship].filter(Boolean).join(', '), t(`methods.${c.method}`),
            c.withdrawn_on ? <span key="w">{t('withdrawnOn', { date: formatDate(c.withdrawn_on, locale) })}</span> : <Badge key="g" tone="ok">{t('given')}</Badge>,
            ...(canEdit ? [!c.withdrawn_on && <Button key="a" size="sm" variant="ghost" onClick={() => setWithdrawing(c)}>{t('withdraw')}</Button>] : []),
          ],
        }))}
      />
      {giving && (
        <SmallDialog
          title={t('add')} submit={tc('save')} onClose={() => setGiving(false)}
          run={(v) => giveConsentAction({ beneficiary_id: beneficiaryId, ...v } as Parameters<typeof giveConsentAction>[0])}
          render={(fields) => (
            <>
              <SelectField name="purpose" label={t('purpose')} required options={['keep_details', 'use_photos'].map((k) => ({ value: k, label: t(`purposes.${k}`) }))} error={fields.purpose} />
              <TextField name="given_on" type="date" label={t('givenOn')} required defaultValue={today} max={today} error={fields.given_on} />
              <TextField name="given_by" label={t('givenBy')} required maxLength={160} error={fields.given_by} />
              <TextField name="relationship" label={t('relationship')} maxLength={80} error={fields.relationship} />
              <SelectField name="method" label={t('method')} required options={['signed', 'thumbprint', 'verbal', 'online'].map((k) => ({ value: k, label: t(`methods.${k}`) }))} error={fields.method} />
            </>
          )}
        />
      )}
      {withdrawing && (
        <SmallDialog
          title={t('withdraw')} intro={t(`purposes.${withdrawing.purpose}`)} submit={tc('save')} onClose={() => setWithdrawing(null)}
          run={(v) => withdrawConsentAction({ id: withdrawing.id, withdrawn_on: v.withdrawn_on, withdrawn_reason: v.withdrawn_reason })}
          render={(fields) => (
            <>
              <TextField name="withdrawn_on" type="date" label={t('withdrawnDate')} required defaultValue={today} min={withdrawing.given_on} max={today} error={fields.withdrawn_on} />
              <TextAreaField name="withdrawn_reason" label={t('reason')} required rows={2} maxLength={500} error={fields.withdrawn_reason} wide />
            </>
          )}
        />
      )}
    </Card>
  );
}

/** Move to the trash, or bring back. */
export function TrashButton({ id, name, trashed }: { id: string; name: string; trashed: boolean }) {
  const t = useTranslations('work.ben');
  const { pending, run } = useQuickSave();
  return (
    <Button variant={trashed ? 'quiet' : 'destructive'} size="sm" disabled={pending}
      onClick={() => (trashed || window.confirm(t('trashAsk', { name }))) && run(() => trashBeneficiaryAction({ id, trash: !trashed }), () => toast.success(trashed ? t('restored', { name }) : t('trashed', { name })))}>
      <Trash2Icon aria-hidden /> {trashed ? t('restore') : t('toTrash')}
    </Button>
  );
}
