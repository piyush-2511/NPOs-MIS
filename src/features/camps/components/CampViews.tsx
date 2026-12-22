'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FileBox } from '@/components/patterns/FileBox';
import { Form, FormDialog, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { DonorPicker } from '@/features/donors/components/DonorPicker';
import { PlacePicker } from '@/features/place-list/components/PlacePicker';
import type { Place } from '@/features/place-list/queries';
import { WhoPicker } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { addCampMemberAction, removeCampMemberAction, saveCampAction } from '../actions';
import type { CampChoices, CampMember, CampRow } from '../queries';

const nameIn = (list: { id: string; name?: string; label?: string }[], id: string | null) => { const x = list.find((i) => i.id === id); return x?.name ?? x?.label ?? ''; };

export function CampList({ choices, canEdit, ...table }: { rows: CampRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: CampChoices; canEdit: boolean }) {
  const t = useTranslations('work.camp');
  const locale = useLocale() as Locale;
  const columns: Column<CampRow>[] = [
    { key: 'name', label: t('name'), cell: (c) => <Link href={`/program/camps/${c.id}`} className="font-medium">{c.name}</Link>, sortable: true, locked: true },
    { key: 'starts_on', label: t('startDate'), cell: (c) => formatDate(c.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('endDate'), cell: (c) => formatDate(c.ends_on, locale) },
    { key: 'type', label: t('type'), cell: (c) => nameIn(choices.types, c.type_id) },
    { key: 'department', label: t('department'), cell: (c) => nameIn(choices.departments, c.department_id) },
    { key: 'branch', label: t('branch'), cell: (c) => nameIn(choices.branches, c.branch_id) },
    { key: 'members', label: t('beneficiaries'), cell: (c) => c.members[0]?.count ?? 0 },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(c) => c.id} viewKey="camps" empty={t('none')}
      mobileTitle={(c) => c.name} mobileSubtitle={(c) => `${formatDate(c.starts_on, locale)} – ${formatDate(c.ends_on, locale)}`}
      toolbar={canEdit && <Button asChild><Link href="/program/camps/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}

export function CampForm({ camp, place, choices, today, onDone }: { camp?: CampRow; place?: Place[]; choices: CampChoices; today: string; onDone?: () => void }) {
  const t = useTranslations('work.camp');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  return (
    <Form
      error={error}
      onSubmit={(v) => save(() => saveCampAction({ ...v, id: camp?.id, ...(choices.pickDonor ? { donor_id: v.donor_id ?? '' } : {}) } as unknown as Parameters<typeof saveCampAction>[0]), (id) => {
        toast.success(tc('saved', { name: String(v.name) }));
        if (onDone) onDone(); else router.push(`/program/camps/${id}`);
      })}
    >
      <FormSection title={t('details')}>
        <FormGrid>
          <TextField name="name" label={t('name')} required maxLength={160} defaultValue={camp?.name} error={fields.name} />
          <SelectField name="type_id" label={t('type')} options={activeOptions(choices.types, (x) => x.label, camp?.type_id ?? undefined)} empty={tc('choose')} defaultValue={camp?.type_id ?? ''} error={fields.type_id} />
          <SelectField name="branch_id" label={t('branch')} required options={activeOptions(choices.branches, (x) => x.name, camp?.branch_id)} empty={tc('choose')} defaultValue={camp?.branch_id ?? ''} error={fields.branch_id} />
          <SelectField name="department_id" label={t('department')} options={activeOptions(choices.departments, (x) => x.name, camp?.department_id ?? undefined)} empty={tc('choose')} defaultValue={camp?.department_id ?? ''} error={fields.department_id} />
          <SelectField name="provider_id" label={t('provider')} options={activeOptions(choices.providers, (x) => x.name, camp?.provider_id ?? undefined)} empty={tc('choose')} defaultValue={camp?.provider_id ?? ''} error={fields.provider_id} />
          <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (x) => x.name, camp?.program_id ?? undefined)} empty={tc('choose')} defaultValue={camp?.program_id ?? ''} error={fields.program_id} />
          <TextField name="starts_on" type="date" label={t('startDate')} required defaultValue={camp?.starts_on ?? today} error={fields.starts_on} />
          <TextField name="ends_on" type="date" label={t('endDate')} required defaultValue={camp?.ends_on ?? today} error={fields.ends_on} />
          {choices.pickDonor && <DonorPicker label={t('donor')} start={camp?.donor_id ? [{ id: camp.donor_id, name: camp.funder ?? '' }] : []} hint={t('donorHint')} error={fields.donor_id} />}
          <TextField name="funder" label={t('funder')} maxLength={160} defaultValue={camp?.funder ?? ''} error={fields.funder} />
          <FileBox name="file_id" label={t('file')} value={camp?.file_id} error={fields.file_id} onBusy={setBusy} />
          <PlacePicker name="place_id" label={t('place')} states={choices.states} chain={place} />
          <TextAreaField name="note" label={t('note')} rows={2} maxLength={2000} defaultValue={camp?.note ?? ''} error={fields.note} wide />
        </FormGrid>
      </FormSection>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="destructive" onClick={() => (onDone ? onDone() : router.back())}>{tc('cancel')}</Button>
        <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
      </div>
    </Form>
  );
}

export function CampHead({ camp, place, choices, today, canEdit }: { camp: CampRow; place: Place[]; choices: CampChoices; today: string; canEdit: boolean }) {
  const t = useTranslations('work.camp');
  const tw = useTranslations('work.form');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState(false);
  if (editing) return <Card><CardBar>{camp.name}</CardBar><CampForm camp={camp} place={place} choices={choices} today={today} onDone={() => setEditing(false)} /></Card>;
  const items: [string, React.ReactNode][] = [
    [t('type'), nameIn(choices.types, camp.type_id)], [t('branch'), nameIn(choices.branches, camp.branch_id)], [t('department'), nameIn(choices.departments, camp.department_id)],
    [t('provider'), nameIn(choices.providers, camp.provider_id)], [t('program'), nameIn(choices.programs, camp.program_id)],
    [t('dates'), `${formatDate(camp.starts_on, locale)} – ${formatDate(camp.ends_on, locale)}`], [t('place'), [...place].reverse().map((p) => p.name).join(', ')],
    [t('funder'), camp.funder], [t('file'), camp.file_id && <a href={`/api/files/${camp.file_id}`} target="_blank" rel="noreferrer">{tw('savedFile')}</a>], [t('note'), camp.note],
  ];
  return (
    <Card>
      <CardBar>{camp.name}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing(true)}><PencilIcon aria-hidden /> {t('edit')}</Button>}</CardBar>
      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
        {items.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex gap-2"><dt className="text-muted-foreground">{k}:</dt><dd className="whitespace-pre-line">{v}</dd></div>)}
      </dl>
    </Card>
  );
}

export function CampMembers({ campId, members, canEdit }: { campId: string; members: CampMember[]; canEdit: boolean }) {
  const t = useTranslations('work.camp');
  const tc = useTranslations('admin');
  const [adding, setAdding] = useState(false);
  const { pending, run } = useQuickSave();
  return (
    <Card>
      <CardBar>{t('membersTitle', { n: members.length })}{canEdit && <Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('addMember')}</Button>}</CardBar>
      <PlainTable
        caption={t('beneficiaries')} empty={t('noMembers')}
        headers={[t('beneficiary'), t('fileNo'), t('phone'), ...(canEdit ? [tc('actions')] : [])]}
        rows={members.map((m) => ({
          key: m.beneficiary_id,
          cells: [
            m.beneficiary ? <Link key="n" href={`/program/beneficiaries/${m.beneficiary.id}`}>{m.beneficiary.name}</Link> : '—', m.beneficiary?.file_no ?? '', m.beneficiary?.phone ?? '',
            ...(canEdit ? [
              <Button key="r" size="sm" variant="ghost" disabled={pending} aria-label={t('removeNamed', { name: m.beneficiary?.name ?? '' })}
                onClick={() => window.confirm(t('removeAsk')) && run(() => removeCampMemberAction({ camp_id: campId, beneficiary_id: m.beneficiary_id }), () => toast.success(t('removed')))}>
                <Trash2Icon aria-hidden />
              </Button>,
            ] : []),
          ],
        }))}
      />
      {adding && <AddCampMember campId={campId} onClose={() => setAdding(false)} />}
    </Card>
  );
}

function AddCampMember({ campId, onClose }: { campId: string; onClose: () => void }) {
  const t = useTranslations('work.camp');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={t('addMember')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => addCampMemberAction({ camp_id: campId, who: String(v.who ?? '') }), () => { toast.success(t('added')); onClose(); })}
    >
      <FormGrid narrow><WhoPicker batches={[]} allowBatch={false} error={fields.who} /></FormGrid>
    </FormDialog>
  );
}
