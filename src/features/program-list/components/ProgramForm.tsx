'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { DonorPicker } from '@/features/donors/components/DonorPicker';
import { activeOptions } from '@/lib/forms/options';
import { saveProgramAction } from '../actions';
import type { ProgramChoices, ProgramRow } from '../queries';

/** `back` is where the person came from: the program list, or the budgets. The id of the program is added to it. */
export function ProgramForm({ program, choices, back }: { program?: ProgramRow; choices: ProgramChoices; back: string }) {
  const t = useTranslations('finance.programs');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const firstStatus = choices.statuses.find((s) => s.active)?.id;
  return (
    <Card>
      <CardBar>{program ? t('edit') : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => save(() => saveProgramAction({ ...v, id: program?.id, ...(choices.pickDonor ? { donor_id: v.donor_id ?? '' } : {}) }), (id) => {
          toast.success(tc('saved', { name: String(v.name) }));
          router.push(`${back}/${id}`);
        })}
      >
        <FormGrid>
          <TextField name="name" label={t('name')} required maxLength={160} defaultValue={program?.name} error={fields.name} />
          <SelectField name="theme_id" label={t('theme')} required options={activeOptions(choices.themes, (x) => x.label, program?.theme_id)} empty={tc('choose')} defaultValue={program?.theme_id ?? ''} error={fields.theme_id} />
          {choices.pickDonor && <DonorPicker label={t('donor')} start={program?.donor_id ? [{ id: program.donor_id, name: program.funder ?? '' }] : []} hint={t('donorHint')} error={fields.donor_id} />}
          <TextField name="funder" label={t('funder')} maxLength={160} hint={t('funderHint')} defaultValue={program?.funder ?? ''} error={fields.funder} />
          <SelectField name="branch_id" label={t('branch')} required options={activeOptions(choices.branches, (x) => x.name, program?.branch_id)} empty={tc('choose')} defaultValue={program?.branch_id ?? ''} error={fields.branch_id} />
          <SelectField name="manager_id" label={t('manager')} required options={activeOptions(choices.people, (x) => x.name, program?.manager_id)} empty={tc('choose')} defaultValue={program?.manager_id ?? ''} error={fields.manager_id} />
          <SelectField name="status_id" label={t('status')} required options={activeOptions(choices.statuses, (x) => x.label, program?.status_id)} defaultValue={program?.status_id ?? firstStatus} error={fields.status_id} />
          <TextField name="starts_on" type="date" label={t('start')} required defaultValue={program?.starts_on} error={fields.starts_on} />
          <TextField name="ends_on" type="date" label={t('end')} defaultValue={program?.ends_on ?? ''} error={fields.ends_on} />
          <TextField name="sanctioned_amount" inputMode="decimal" label={t('amount')} required hint={t('amountHint')} defaultValue={program?.sanctioned_amount} error={fields.sanctioned_amount} />
          <TextField name="target_beneficiaries" inputMode="numeric" label={t('target')} defaultValue={program?.target_beneficiaries ?? ''} error={fields.target_beneficiaries} />
          <TextAreaField name="description" label={t('description')} rows={4} maxLength={4000} defaultValue={program?.description ?? ''} error={fields.description} wide />
        </FormGrid>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
