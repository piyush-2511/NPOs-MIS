'use client';

import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { saveOrganisationAction } from '../actions';
import type { Organisation } from '../queries';
import { AddressFields } from './AddressFields';

export function OrganisationForm({ org, states }: { org: Organisation; states: string[] }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const { pending, error, fields, save } = useSave();
  const month = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { month: 'long', timeZone: 'UTC' });
  const months = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: month.format(new Date(Date.UTC(2026, i, 1))) }));
  return (
    <Card>
      <CardBar>{t('org.title')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveOrganisationAction(v), () => toast.success(t('org.saved')))}>
        <FormSection title={t('org.details')}>
          <FormGrid>
            <TextField name="name" label={t('org.name')} required maxLength={160} defaultValue={org.name} error={fields.name} />
            <TextField name="short_name" label={t('org.shortName')} required maxLength={40} defaultValue={org.short_name} error={fields.short_name} />
            <TextField name="head_name" label={t('org.head')} maxLength={120} defaultValue={org.head_name ?? ''} error={fields.head_name} />
            <SelectField name="financial_year_start_month" label={t('org.yearStart')} required options={months} defaultValue={String(org.financial_year_start_month)} error={fields.financial_year_start_month} />
            <TextAreaField name="mission" label={t('org.mission')} maxLength={2000} defaultValue={org.mission ?? ''} error={fields.mission} wide />
            <TextAreaField name="about" label={t('org.about')} maxLength={4000} defaultValue={org.about ?? ''} error={fields.about} wide />
          </FormGrid>
        </FormSection>
        <FormSection title={t('org.registration')}>
          <FormGrid>
            <TextField name="pan" label={t('org.pan')} maxLength={10} className="uppercase" defaultValue={org.pan ?? ''} error={fields.pan} />
            <TextField name="reg_80g_number" label={t('org.number80g')} maxLength={60} defaultValue={org.reg_80g_number ?? ''} error={fields.reg_80g_number} />
            <TextField name="reg_80g_valid_until" type="date" label={t('org.valid80g')} defaultValue={org.reg_80g_valid_until ?? ''} error={fields.reg_80g_valid_until} />
            <TextAreaField name="reg_80g_details" label={t('org.details80g')} maxLength={1000} defaultValue={org.reg_80g_details ?? ''} error={fields.reg_80g_details} wide />
            <TextAreaField name="fcra_details" label={t('org.fcra')} maxLength={1000} defaultValue={org.fcra_details ?? ''} error={fields.fcra_details} wide />
          </FormGrid>
        </FormSection>
        <FormSection title={t('org.contact')}>
          <FormGrid>
            <AddressFields value={org} states={states} errors={fields} />
            <TextField name="website" label={t('org.website')} maxLength={200} inputMode="url" defaultValue={org.website ?? ''} error={fields.website} />
          </FormGrid>
        </FormSection>
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? t('saving') : t('submit')}</Button></div>
      </Form>
    </Card>
  );
}
