'use client';

import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { saveFundSettingsAction } from '../actions';
import type { FundSettings } from '../queries';

export function FundSettingsForm({ settings: s, categories, accounts }: FundSettings) {
  const t = useTranslations('fund.settings');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const pick = (name: 'general_category_id' | 'grant_category_id' | 'corpus_category_id' | 'bank_source_id' | 'cash_source_id' | 'foreign_source_id', list: FundSettings['accounts'], hint?: string) => (
    <SelectField name={name} label={t(name)} options={activeOptions(list, (x) => x.name, s[name])} empty={t('first')} defaultValue={s[name] ?? ''} hint={hint} error={fields[name]} />
  );
  return (
    <Card>
      <CardBar>{t('title')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveFundSettingsAction(v), () => toast.success(tc('saved', { name: t('title') })))}>
        <FormSection title={t('receipts')}>
          <p className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t('caNote')}</p>
          <FormGrid>
            <TextField name="cash_limit" inputMode="decimal" label={t('cash_limit')} required hint={t('cashHint')} defaultValue={String(s.cash_limit)} error={fields.cash_limit} />
            <TextField name="signatory_name" label={t('signatory_name')} maxLength={120} defaultValue={s.signatory_name ?? ''} error={fields.signatory_name} />
            <TextField name="signatory_title" label={t('signatory_title')} maxLength={120} defaultValue={s.signatory_title ?? ''} error={fields.signatory_title} />
          </FormGrid>
          <TextAreaField name="tax_note" label={t('tax_note')} required rows={3} maxLength={1200} defaultValue={s.tax_note} error={fields.tax_note} />
          <TextAreaField name="tax_note_hi" lang="hi" label={t('tax_note_hi')} required rows={3} maxLength={1200} defaultValue={s.tax_note_hi} error={fields.tax_note_hi} />
          <TextAreaField name="thanks_note" label={t('thanks_note')} rows={2} maxLength={600} defaultValue={s.thanks_note} error={fields.thanks_note} />
          <TextAreaField name="thanks_note_hi" lang="hi" label={t('thanks_note_hi')} rows={2} maxLength={600} defaultValue={s.thanks_note_hi} error={fields.thanks_note_hi} />
        </FormSection>
        {accounts.length > 0 && (
          <FormSection title={t('finance')}>
            <p className="text-sm text-muted-foreground">{t('financeIntro')}</p>
            <FormGrid>
              {pick('general_category_id', categories)}{pick('grant_category_id', categories)}{pick('corpus_category_id', categories)}
              {pick('bank_source_id', accounts)}{pick('cash_source_id', accounts)}{pick('foreign_source_id', accounts, t('foreignHint'))}
            </FormGrid>
          </FormSection>
        )}
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>
      </Form>
    </Card>
  );
}
