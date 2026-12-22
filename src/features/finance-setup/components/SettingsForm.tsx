'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, FormSection, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { saveSettingsAction } from '../actions';
import type { FinanceSettings } from '../queries';

export function SettingsForm({ value, people }: { value: FinanceSettings; people: { id: string; name: string; active: boolean }[] }) {
  const t = useTranslations('finance.setup');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const money = (name: keyof FinanceSettings, hint?: string) => (
    <TextField name={name} inputMode="decimal" label={t(`settings.${name}`)} required hint={hint} defaultValue={String(value[name])} error={fields[name]} />
  );
  return (
    <Card>
      <CardBar>{t('settingsTitle')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveSettingsAction(v), () => toast.success(t('settingsSaved')))}>
        <FormSection title={t('claims')}>
          <FormGrid>
            <SelectField name="claim_supervisor_id" label={t('settings.claim_supervisor_id')} hint={t('supervisorHint')} options={activeOptions(people, (p) => p.name, value.claim_supervisor_id)} empty={t('noSupervisor')} defaultValue={value.claim_supervisor_id ?? ''} error={fields.claim_supervisor_id} />
            {money('claim_admin_above', t('adminAboveHint'))}
          </FormGrid>
        </FormSection>
        <FormSection title={t('checks')}>
          <FormGrid>
            {money('bill_needed_above', t('billHint'))}
            {money('unusual_above', t('unusualHint'))}
          </FormGrid>
        </FormSection>
        <FormSection title={t('tally')}>
          <FormGrid>
            <TextField name="tally_company" label={t('settings.tally_company')} required maxLength={160} hint={t('companyHint')} defaultValue={value.tally_company} error={fields.tally_company} />
            <TextField name="voucher_prefix" label={t('settings.voucher_prefix')} required maxLength={10} hint={t('prefixHint', { example: `${value.voucher_prefix}/26-27/0001` })} defaultValue={value.voucher_prefix} error={fields.voucher_prefix} />
            {money('opening_balance', t('openingHint'))}
          </FormGrid>
        </FormSection>
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : t('save')}</Button></div>
      </Form>
    </Card>
  );
}
