'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FlexInput } from '@/components/patterns/FlexFields';
import { CheckField, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readFlex, shownSections } from '@/lib/forms/flex-values';
import { activeOptions } from '@/lib/forms/options';
import { saveEmployeeAction } from '../actions';
import type { EmployeeChoices, EmployeeName, EmployeeRow } from '../queries';
import { PAY_BASIS } from '../schema';

type JobProps = { choices: EmployeeChoices; names: EmployeeName[]; employee?: EmployeeRow; today: string; errors: Record<string, string>; typeId: string; onType: (id: string) => void };

/** Where and as what a person works: the same boxes in the induction, in Quick Add and in the file. */
export function JobFields({ choices, names, employee: e, today, errors, typeId, onType }: JobProps) {
  const t = useTranslations('hr.emp');
  const tc = useTranslations('admin');
  const pick = tc('choose');
  return (
    <FormGrid>
      <SelectField name="designation_id" label={t('designation')} required empty={pick} options={activeOptions(choices.lists.designation, (x) => x.label, e?.designation_id)} defaultValue={e?.designation_id ?? ''} error={errors.designation_id} />
      <SelectField name="department_id" label={t('department')} required empty={pick} options={activeOptions(choices.departments, (x) => x.name, e?.department_id)} defaultValue={e?.department_id ?? ''} error={errors.department_id} />
      <SelectField name="branch_id" label={t('branch')} required empty={pick} options={activeOptions(choices.branches, (x) => x.name, e?.branch_id)} defaultValue={e?.branch_id ?? (choices.branches.length === 1 ? choices.branches[0]!.id : '')} error={errors.branch_id} />
      <SelectField name="type_id" label={t('type')} required options={activeOptions(choices.form.types, (x) => x.name, e?.type_id)} value={typeId} onChange={(ev) => onType(ev.target.value)} error={errors.type_id} />
      <TextField name="joined_on" type="date" label={t('joined')} required defaultValue={e?.joined_on ?? today} error={errors.joined_on} />
      <TextField name="probation_ends_on" type="date" label={t('probation')} defaultValue={e?.probation_ends_on ?? ''} error={errors.probation_ends_on} />
      <SelectField name="pay_basis" label={t('payBasis')} required options={PAY_BASIS.map((k) => ({ value: k, label: t(`basis.${k}`) }))} defaultValue={e?.pay_basis ?? 'payroll'} error={errors.pay_basis} />
      <SelectField name="reports_to" label={t('reportsTo')} empty={t('nobody')} options={activeOptions(names.filter((n) => n.id !== e?.id), (x) => x.name, e?.reports_to)} defaultValue={e?.reports_to ?? ''} error={errors.reports_to} />
      <CheckField name="fcra_funded" label={t('fcra')} defaultChecked={e?.fcra_funded} />
    </FormGrid>
  );
}

/** Quick Add, and the details of the staff file. */
export function EmployeeForm({ choices, names, employee: e, today, readOnly }: { choices: EmployeeChoices; names: EmployeeName[]; employee?: EmployeeRow; today: string; readOnly?: boolean }) {
  const t = useTranslations('hr.emp');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const [typeId, setTypeId] = useState(e?.type_id ?? choices.form.types.find((x) => x.active)?.id ?? '');
  const statuses = choices.lists.employee_status.filter((s) => e || s.behaviour !== 'left');
  const [statusId, setStatusId] = useState(e?.status_id ?? statuses.find((s) => s.active)?.id ?? '');
  const sections = shownSections(choices.form, 'main', typeId);
  const all = sections.flatMap((s) => s.fields);
  const values: Record<string, unknown> = e ? { ...e.data, ...Object.fromEntries(all.filter((f) => f.core).map((f) => [f.key, (e as unknown as Record<string, unknown>)[f.core!]])) } : {};
  const leaving = e && (statuses.find((s) => s.id === statusId)?.behaviour === 'left' || !!e.left_on || statusId !== e.status_id);
  return (
    <Card className="space-y-3">
      <CardBar>{e ? t('details') : t('quickAdd')}</CardBar>
      <Form
        error={error}
        onSubmit={(v, fd) => save(() => saveEmployeeAction({ ...v, id: e?.id, type_id: typeId, values: readFlex(all, fd) }), (id) => {
          toast.success(tc('saved', { name: String(fd.get('x_name') ?? e?.name ?? '') }));
          if (!e) router.push(`/hr/employees/${id}`);
        })}
      >
        <fieldset disabled={readOnly} className="contents">
          {sections.map((s) => (
            <FormSection key={s.id} title={s.name}>
              <FormGrid>{s.fields.map((f) => <FlexInput key={f.id} field={f} value={values[f.key]} error={fields[f.key]} onBusy={setBusy} />)}</FormGrid>
            </FormSection>
          ))}
          <FormSection title={t('job')}>
            <JobFields {...{ choices, names, today, typeId }} employee={e} errors={fields} onType={setTypeId} />
          </FormSection>
          <FormSection title={t('status')}>
            <FormGrid>
              <SelectField name="status_id" label={t('status')} required options={activeOptions(statuses, (x) => x.label, e?.status_id)} value={statusId} onChange={(ev) => setStatusId(ev.target.value)} error={fields.status_id} />
              {leaving && <TextField name="left_on" type="date" label={t('leftOn')} defaultValue={e.left_on ?? ''} hint={t('leftHint')} error={fields.left_on} />}
              {leaving && <TextAreaField name="left_reason" label={t('leftReason')} maxLength={500} rows={2} defaultValue={e.left_reason ?? ''} error={fields.left_reason} />}
            </FormGrid>
          </FormSection>
        </fieldset>
        {!readOnly && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
          </div>
        )}
      </Form>
    </Card>
  );
}
