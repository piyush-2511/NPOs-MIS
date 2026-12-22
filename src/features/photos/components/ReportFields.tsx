'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { FieldError, FormGrid, FormSection, SelectField, TextAreaField, TextField } from '@/components/patterns/Form';
import { PlacePicker } from '@/features/place-list/components/PlacePicker';
import { activeOptions } from '@/lib/forms/options';
import type { PhotoChoices, PhotoDetail } from '../queries';
import { MAX_THEMES } from '../schema';

type Report = PhotoDetail['report'] & { themes: string[]; chain: Parameters<typeof PlacePicker>[0]['chain'] };

/** Where and when, and the short field report. The same for a new upload and for a correction. */
export function ReportFields({ report, choices, fields, today, takenBy }: { report?: Report; choices: PhotoChoices; fields: Record<string, string>; today: string; takenBy?: string }) {
  const t = useTranslations('mkt.report');
  const tc = useTranslations('admin');
  return (
    <>
      <FormSection title={t('where')}>
        <FormGrid>
          <SelectField name="program_id" label={t('program')} required options={activeOptions(choices.programs, (p) => p.name, report?.program_id)} empty={tc('choose')} defaultValue={report?.program_id ?? ''} error={fields.program_id} />
          <SelectField name="activity_type_id" label={t('activity')} required options={activeOptions(choices.activities, (a) => a.label, report?.activity_type_id)} empty={tc('choose')} defaultValue={report?.activity_type_id ?? ''} error={fields.activity_type_id} />
          <TextField name="event_on" type="date" label={t('date')} required max={today} defaultValue={report?.event_on ?? today} error={fields.event_on} />
          <TextField name="taken_by" label={t('takenBy')} maxLength={120} defaultValue={report?.taken_by ?? takenBy ?? ''} error={fields.taken_by} />
          {choices.states.length > 0 && <PlacePicker name="place_id" label={t('place')} states={choices.states} chain={report?.chain} />}
          <TextField name="place_name" label={choices.states.length ? t('spot') : t('village')} required={!choices.states.length} maxLength={160} hint={choices.states.length ? t('spotHint') : undefined} defaultValue={report?.place_name ?? ''} error={fields.place_name} />
        </FormGrid>
      </FormSection>
      <FormSection title={t('title')}>
        <FormGrid>
          <TextAreaField name="what_happened" label={t('what')} required rows={3} maxLength={2000} hint={t('whatHint')} defaultValue={report?.what_happened} error={fields.what_happened} wide />
          <TextAreaField name="problem" label={t('problem')} rows={2} maxLength={2000} defaultValue={report?.problem ?? ''} error={fields.problem} />
          <TextAreaField name="who_affected" label={t('who')} rows={2} maxLength={2000} defaultValue={report?.who_affected ?? ''} error={fields.who_affected} />
          <TextAreaField name="result" label={t('result')} rows={2} maxLength={2000} defaultValue={report?.result ?? ''} error={fields.result} />
          <TextField name="beneficiaries_count" inputMode="numeric" label={t('count')} defaultValue={report?.beneficiaries_count ?? ''} error={fields.beneficiaries_count} />
        </FormGrid>
        <Themes list={choices.themes} start={report?.themes ?? []} error={fields.themes} />
      </FormSection>
    </>
  );
}

function Themes({ list, start, error }: { list: PhotoChoices['themes']; start: string[]; error?: string }) {
  const t = useTranslations('mkt.report');
  const [picked, setPicked] = useState(start);
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] text-muted-foreground">{t('themes', { n: MAX_THEMES })}</legend>
      <div className="flex flex-wrap gap-2">
        {list.filter((x) => x.active || start.includes(x.id)).map((x) => {
          const on = picked.includes(x.id);
          return (
            <label key={x.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm has-checked:bg-muted has-disabled:cursor-default has-disabled:opacity-50">
              <input type="checkbox" name="themes" value={x.id} checked={on} disabled={!on && picked.length >= MAX_THEMES} onChange={() => setPicked(on ? picked.filter((i) => i !== x.id) : [...picked, x.id])} className="size-4 accent-primary" />
              {x.label}
            </label>
          );
        })}
      </div>
      <FieldError code={error} />
    </fieldset>
  );
}
