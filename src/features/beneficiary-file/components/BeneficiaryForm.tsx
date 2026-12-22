'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FlexInput } from '@/components/patterns/FlexFields';
import { Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readFlex, shownSections, type FlexForm } from '@/lib/forms/flex-values';
import { activeOptions } from '@/lib/forms/options';
import { saveBeneficiaryAction } from '../actions';
import type { BeneficiaryRow } from '../queries';

/**
 * Registers a beneficiary, or changes the details of one. The fields are the admin's: each type shows its own.
 * When changing, the branch is moved with "Change Location", and a new status asks for the date of the change.
 */
export function BeneficiaryForm({ form, beneficiary, branchName, today, defaults }: {
  form: FlexForm; beneficiary?: BeneficiaryRow; branchName?: string; today: string; defaults: Record<string, unknown>;
}) {
  const t = useTranslations('work.ben');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const types = form.types.filter((x) => x.active || x.id === beneficiary?.type_id);
  const [typeId, setTypeId] = useState(beneficiary?.type_id ?? types[0]?.id ?? '');
  const sections = shownSections(form, 'main', typeId);
  const values: Record<string, unknown> = beneficiary
    ? { ...beneficiary.data, ...Object.fromEntries(sections.flatMap((s) => s.fields).filter((f) => f.core).map((f) => [f.key, (beneficiary as unknown as Record<string, unknown>)[f.core!]])) }
    : defaults;

  return (
    <Card>
      <CardBar>{beneficiary ? t('details') : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v, fd) => {
          const shown = sections.flatMap((s) => s.fields).filter((f) => !(beneficiary && f.core === 'branch_id'));
          save(() => saveBeneficiaryAction({ id: beneficiary?.id, type_id: typeId, values: readFlex(shown, fd), status_on: v.status_on, status_reason: v.status_reason }), (id) => {
            toast.success(tc('saved', { name: String(fd.get('x_name') ?? '') }));
            if (!beneficiary) router.push(`/program/beneficiaries/${id}`);
          });
        }}
      >
        {sections.map((s, i) => (
          <FormSection key={s.id} title={s.name}>
            <FormGrid>
              {i === 0 && (
                <SelectField
                  name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.name, beneficiary?.type_id)}
                  value={typeId} onChange={(e) => setTypeId(e.target.value)} error={fields.type_id}
                />
              )}
              {s.fields.map((f) =>
                beneficiary && f.core === 'branch_id' ? (
                  <TextField key={f.id} name="branch_shown" label={f.label} value={branchName ?? ''} readOnly hint={t('branchHint')} />
                ) : (
                  <FlexInput key={f.id} field={f} value={values[f.key]} error={fields[f.key]} onBusy={setBusy} />
                ),
              )}
              {beneficiary && s.fields.some((f) => f.core === 'status_id') && (
                <>
                  <TextField name="status_on" type="date" label={t('statusOn')} max={today} hint={t('statusOnHint')} error={fields.status_on} />
                  <TextAreaField name="status_reason" label={t('statusReason')} rows={2} maxLength={1000} error={fields.status_reason} />
                </>
              )}
            </FormGrid>
          </FormSection>
        ))}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
