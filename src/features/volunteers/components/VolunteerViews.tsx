'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardCheckIcon, FolderOpenIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FlexInput } from '@/components/patterns/FlexFields';
import { Form, FormGrid, FormSection, SelectField, useSave } from '@/components/patterns/Form';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readFlex, shownSections, showFlex } from '@/lib/forms/flex-values';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { saveVolunteerAction } from '../actions';
import type { VolunteerChoices, VolunteerRow } from '../queries';

export function VolunteerForm({ choices, volunteer: v, defaults = {}, readOnly }: { choices: VolunteerChoices; volunteer?: VolunteerRow; defaults?: Record<string, unknown>; readOnly?: boolean }) {
  const t = useTranslations('hr.vol');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const { types } = choices.form;
  const [typeId, setTypeId] = useState(v?.type_id ?? types.find((x) => x.active)?.id ?? '');
  const sections = shownSections(choices.form, 'main', typeId);
  const all = sections.flatMap((s) => s.fields);
  const values: Record<string, unknown> = v ? { ...v.data, ...Object.fromEntries(all.filter((f) => f.core).map((f) => [f.key, (v as unknown as Record<string, unknown>)[f.core!]])) } : defaults;
  return (
    <Card className="space-y-3">
      <CardBar>{v ? t('details') : t('add')}</CardBar>
      <Form error={error} onSubmit={(_, fd) => save(() => saveVolunteerAction({ id: v?.id, type_id: typeId, values: readFlex(all, fd) }), (id) => {
        toast.success(tc('saved', { name: String(fd.get('x_name') ?? '') }));
        if (!v) router.push(`/hr/volunteers/${id}`);
      })}>
        <fieldset disabled={readOnly} className="contents">
          {sections.map((s, i) => (
            <FormSection key={s.id} title={s.name}>
              <FormGrid>
                {i === 0 && <SelectField name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.name, v?.type_id)} value={typeId} onChange={(e) => setTypeId(e.target.value)} error={fields.type_id} />}
                {s.fields.map((f) => <FlexInput key={f.id} field={f} value={values[f.key]} error={fields[f.key]} onBusy={setBusy} />)}
              </FormGrid>
            </FormSection>
          ))}
        </fieldset>
        {!readOnly && <div className="flex justify-end gap-2"><Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button><Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button></div>}
      </Form>
    </Card>
  );
}

export function VolunteerList({ choices, canEdit, ...table }: { rows: VolunteerRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: VolunteerChoices; canEdit: boolean }) {
  const t = useTranslations('hr.vol');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [chosen, setChosen] = useState<string>();
  const open = table.rows.find((v) => v.id === chosen) ?? table.rows[0];
  const type = (v: VolunteerRow) => choices.form.types.find((x) => x.id === v.type_id)?.name ?? '';
  const branch = (v: VolunteerRow) => choices.branches.find((x) => x.id === v.branch_id)?.name ?? '';
  const badge = (v: VolunteerRow) => { const s = choices.statuses.find((x) => x.id === v.status_id); return <Badge tone={s?.behaviour === 'closed' ? 'neutral' : 'ok'}>{s?.label}</Badge>; };
  const field = (v: VolunteerRow, key: string) => { const f = choices.form.sections.flatMap((s) => s.fields).find((x) => x.key === key); return f ? showFlex(f, v.data[key], '', '') : ''; };
  const columns: Column<VolunteerRow>[] = [
    { key: 'name', label: t('name'), cell: (v) => <Link href={`/hr/volunteers/${v.id}`} className="font-medium">{v.name}</Link>, sortable: true, locked: true },
    { key: 'file_no', label: t('number'), cell: (v) => v.file_no, sortable: true }, { key: 'registered_on', label: t('registered'), cell: (v) => formatDate(v.registered_on, locale), sortable: true },
    { key: 'type', label: t('type'), cell: type }, { key: 'branch', label: t('branch'), cell: branch }, { key: 'phone', label: t('phone'), cell: (v) => v.phone ?? '' }, { key: 'status', label: t('status'), cell: badge },
  ];
  return (
    <ListWithPanel panel={open && (
      <SidePanel label={t('chosen')} title={open.name} actions={
        <div className="grid w-full grid-cols-2 gap-2">
          <Button asChild variant="quiet"><Link href={`/hr/volunteers/${open.id}`} className="no-underline"><FolderOpenIcon aria-hidden /> {t('file')}</Link></Button>
          {canEdit && <Button asChild variant="quiet"><Link href={`/hr/volunteer-assessments/new?volunteer=${open.id}`} className="no-underline"><ClipboardCheckIcon aria-hidden /> {t('assess')}</Link></Button>}
        </div>
      }>
        <Details items={[[t('number'), open.file_no], [t('status'), badge(open)], [t('type'), type(open)], [t('branch'), branch(open)], [t('phone'), open.phone], [t('email'), open.email], [t('skills'), field(open, 'skills')], [t('company'), field(open, 'company')]]} />
      </SidePanel>
    )}>
      <DataTable {...table} columns={columns} rowKey={(v) => v.id} viewKey="volunteers" onRowClick={(v) => setChosen(v.id)} rowLabel={(v) => tc('showNamed', { name: v.name })} activeKey={open?.id}
        mobileTitle={(v) => <span className="flex flex-wrap items-center gap-2">{v.name} {badge(v)}</span>} mobileSubtitle={(v) => `${v.file_no} · ${type(v)}`} empty={t('none')}
        toolbar={canEdit && <Button asChild><Link href="/hr/volunteers/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>} />
    </ListWithPanel>
  );
}
