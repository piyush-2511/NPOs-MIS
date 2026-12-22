'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { activeOptions } from '@/lib/forms/options';
import { moveBeneficiaryAction } from '../actions';

/** "Change Location": moves a beneficiary to another branch. The move is kept in the file's history. */
export function ChangeLocation({ id, name, branchId, branches, today, onClose }: {
  id: string; name: string; branchId: string; branches: { id: string; name: string; active: boolean }[]; today: string; onClose: () => void;
}) {
  const t = useTranslations('work.ben');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={t('changeLocation')} intro={t('moveIntro', { name })} onClose={onClose} pending={pending} error={error} submitLabel={t('move')}
      onSubmit={(v) => save(() => moveBeneficiaryAction({ id, branch_id: v.branch_id, on: v.on, reason: v.reason }), () => {
        toast.success(t('moved', { name }));
        onClose();
      })}
    >
      <FormGrid narrow>
        <TextField name="current" label={t('currentLocation')} value={branches.find((b) => b.id === branchId)?.name ?? ''} readOnly />
        <SelectField name="branch_id" label={t('newLocation')} required options={activeOptions(branches.filter((b) => b.id !== branchId), (b) => b.name)} empty={t('choose')} error={fields.branch_id} />
        <TextField name="on" type="date" label={t('changeDate')} required defaultValue={today} max={today} error={fields.on} />
        <TextAreaField name="reason" label={t('reason')} rows={2} maxLength={500} error={fields.reason} wide />
      </FormGrid>
    </FormDialog>
  );
}
