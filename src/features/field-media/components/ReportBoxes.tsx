'use client';

import { useTranslations } from 'next-intl';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type Boxes = { whatHappened: string; problemSeen: string; whoAffected: string; result: string };
const KEYS = ['whatHappened', 'problemSeen', 'whoAffected', 'result'] as const;

/** The field report in four short boxes; only "what happened" is required. Typed in any language, kept as written. */
export function ReportBoxes({ value, onChange, error }: { value: Boxes; onChange: (v: Boxes) => void; error?: string }) {
  const t = useTranslations('media');
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1 text-sm font-semibold">{t('report.title')}</legend>
      <p className="text-sm text-muted-foreground">{t('report.help')}</p>
      {KEYS.map((k, i) => (
        <div key={k} className="flex flex-col gap-1.5">
          <Label htmlFor={`rb-${k}`}>
            {t(`report.${k}`)}
            {i === 0 ? ` ${t('report.required')}` : ''}
          </Label>
          <Textarea
            id={`rb-${k}`}
            value={value[k]}
            onChange={(e) => onChange({ ...value, [k]: e.target.value })}
            maxLength={2000}
            required={i === 0}
            className="min-h-20 text-base"
            placeholder={t(`report.${k}Hint`)}
          />
          {i === 0 && error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}
        </div>
      ))}
    </fieldset>
  );
}
