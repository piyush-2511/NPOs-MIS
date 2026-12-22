'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FileBox } from '@/components/patterns/FileBox';
import { Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatINR, formatNumber } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { saveExternalAction } from '../actions';
import type { ExternalChoices, ExternalRow } from '../queries';

const nameIn = (list: { id: string; name?: string; label?: string }[], id: string | null) => { const x = list.find((i) => i.id === id); return x?.name ?? x?.label ?? ''; };

/** Trainings and events run by others that the NGO's people or beneficiaries took part in. */
export function ExternalList({ choices, canEdit, ...table }: { rows: ExternalRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: ExternalChoices; canEdit: boolean }) {
  const t = useTranslations('work.ext');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const columns: Column<ExternalRow>[] = [
    { key: 'name', label: t('name'), cell: (x) => <span className="font-medium">{x.name}</span>, sortable: true, locked: true },
    { key: 'starts_on', label: t('startDate'), cell: (x) => formatDate(x.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('endDate'), cell: (x) => formatDate(x.ends_on, locale) },
    { key: 'category', label: t('category'), cell: (x) => nameIn(choices.categories, x.category_id) },
    { key: 'location', label: t('location'), cell: (x) => x.location ?? '' },
    { key: 'participants', label: t('participants'), cell: (x) => (x.participants === null ? '' : formatNumber(x.participants, locale)) },
    { key: 'cash', label: t('cash'), cell: (x) => formatINR(x.contribution_cash, locale) },
    ...(canEdit ? [{ key: 'edit', label: tc('actions'), locked: true, cell: (x: ExternalRow) => <Button asChild size="sm" variant="ghost"><Link href={`/program/external-programs/${x.id}`} aria-label={tc('editNamed', { name: x.name })}><PencilIcon aria-hidden /></Link></Button> }] : []),
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(x) => x.id} viewKey="external-programs" empty={t('none')}
      mobileTitle={(x) => x.name} mobileSubtitle={(x) => `${formatDate(x.starts_on, locale)} · ${x.location ?? ''}`}
      toolbar={canEdit && <Button asChild><Link href="/program/external-programs/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}

export function ExternalForm({ item, choices, today }: { item?: ExternalRow; choices: ExternalChoices; today: string }) {
  const t = useTranslations('work.ext');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <CardBar>{item ? item.name : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => save(() => saveExternalAction({ ...v, id: item?.id } as unknown as Parameters<typeof saveExternalAction>[0]), () => {
          toast.success(tc('saved', { name: String(v.name) }));
          router.push('/program/external-programs');
        })}
      >
        <FormSection title={t('details')}>
          <FormGrid>
            <TextField name="name" label={t('name')} required maxLength={160} defaultValue={item?.name} error={fields.name} />
            <SelectField name="category_id" label={t('category')} options={activeOptions(choices.categories, (x) => x.label, item?.category_id ?? undefined)} empty={tc('choose')} defaultValue={item?.category_id ?? ''} error={fields.category_id} />
            <SelectField name="branch_id" label={t('branch')} required options={activeOptions(choices.branches, (x) => x.name, item?.branch_id)} empty={tc('choose')} defaultValue={item?.branch_id ?? ''} error={fields.branch_id} />
            <SelectField name="department_id" label={t('department')} options={activeOptions(choices.departments, (x) => x.name, item?.department_id ?? undefined)} empty={tc('choose')} defaultValue={item?.department_id ?? ''} error={fields.department_id} />
            <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (x) => x.name, item?.program_id ?? undefined)} empty={tc('choose')} defaultValue={item?.program_id ?? ''} error={fields.program_id} />
            <TextField name="location" label={t('location')} maxLength={200} defaultValue={item?.location ?? ''} error={fields.location} />
            <TextField name="starts_on" type="date" label={t('startDate')} required defaultValue={item?.starts_on ?? today} error={fields.starts_on} />
            <TextField name="ends_on" type="date" label={t('endDate')} required defaultValue={item?.ends_on ?? today} error={fields.ends_on} />
            <TextField name="participants" label={t('participants')} inputMode="numeric" defaultValue={item?.participants === null || item?.participants === undefined ? '' : String(item.participants)} error={fields.participants} />
            <TextField name="trainer" label={t('trainer')} maxLength={160} defaultValue={item?.trainer ?? ''} error={fields.trainer} />
          </FormGrid>
        </FormSection>
        <FormSection title={t('contribution')}>
          <FormGrid>
            <TextField name="contribution_cash" label={t('cash')} inputMode="decimal" defaultValue={String(item?.contribution_cash ?? 0)} error={fields.contribution_cash} />
            <TextField name="contribution_kind" label={t('kind')} hint={t('kindHint')} maxLength={500} defaultValue={item?.contribution_kind ?? ''} error={fields.contribution_kind} />
            <FileBox name="file_id" label={t('file')} value={item?.file_id} error={fields.file_id} onBusy={setBusy} />
          </FormGrid>
        </FormSection>
        <FormSection title={t('result')}>
          <FormGrid>
            <TextAreaField name="outcome" label={t('outcome')} rows={3} maxLength={2000} defaultValue={item?.outcome ?? ''} error={fields.outcome} wide />
            <TextAreaField name="follow_up" label={t('followUp')} rows={3} maxLength={2000} defaultValue={item?.follow_up ?? ''} error={fields.follow_up} wide />
          </FormGrid>
        </FormSection>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
