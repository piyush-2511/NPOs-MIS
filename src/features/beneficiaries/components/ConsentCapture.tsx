'use client';

import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileField, type StoredFile } from '@/components/patterns/FileField';
import { CONSENT_ITEMS, CONSENT_METHODS, GUARDIAN_RELATIONS } from '../schema';

export type ConsentValue = {
  items: Record<(typeof CONSENT_ITEMS)[number], boolean>;
  givenBy: 'self' | 'guardian';
  guardianName: string;
  guardianRelation: string;
  method: (typeof CONSENT_METHODS)[number];
  language: 'en' | 'hi';
  file: StoredFile | null;
};

export const emptyConsent = (minor: boolean): ConsentValue => ({
  items: { data: false, photos: false, sharing: false, contact: false },
  givenBy: minor ? 'guardian' : 'self',
  guardianName: '',
  guardianRelation: '',
  method: 'thumb_impression',
  language: 'hi',
  file: null,
});

/**
 * Itemised consent in the person's language (DPDP): data, photos, sharing in reports, contact. Each item is a
 * separate choice; only "data" is needed to register. Minors need a guardian's consent.
 */
export function ConsentCapture({ value, onChange, minor }: { value: ConsentValue; onChange: (v: ConsentValue) => void; minor: boolean }) {
  const t = useTranslations('program');
  const set = (patch: Partial<ConsentValue>) => onChange({ ...value, ...patch });
  const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-border p-4">
      <legend className="px-1 text-sm font-semibold">{t('consent.title')}</legend>
      <p className="text-sm text-muted-foreground">{t('consent.readOut')}</p>
      {minor && <p className="rounded-lg bg-info-bg px-3 py-2 text-sm text-info-fg">{t('consent.minor')}</p>}
      <div className="flex flex-col gap-2">
        {CONSENT_ITEMS.map((k) => (
          <label key={k} className="flex min-h-11 items-start gap-3 rounded-lg bg-secondary px-3 py-2 text-sm">
            <Checkbox className="mt-0.5" checked={value.items[k]} onCheckedChange={(v) => set({ items: { ...value.items, [k]: v === true } })} />
            <span>
              <span className="font-medium">{t(`consent.items.${k}`)}</span>
              {k === 'data' && <span className="text-muted-foreground"> · {t('consent.required')}</span>}
            </span>
          </label>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cs-by">{t('consent.givenBy')}</Label>
          <select id="cs-by" className={selectCls} value={value.givenBy} disabled={minor} onChange={(e) => set({ givenBy: e.target.value as 'self' | 'guardian' })}>
            <option value="self">{t('consent.self')}</option>
            <option value="guardian">{t('consent.guardian')}</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cs-method">{t('consent.method')}</Label>
          <select id="cs-method" className={selectCls} value={value.method} onChange={(e) => set({ method: e.target.value as ConsentValue['method'] })}>
            {CONSENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`consent.methods.${m}`)}
              </option>
            ))}
          </select>
        </div>
        {value.givenBy === 'guardian' && (
          <>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cs-gname">{t('consent.guardianName')}</Label>
              <Input id="cs-gname" value={value.guardianName} onChange={(e) => set({ guardianName: e.target.value })} maxLength={120} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="cs-grel">{t('beneficiaries.guardianRelation')}</Label>
              <select id="cs-grel" className={selectCls} value={value.guardianRelation} onChange={(e) => set({ guardianRelation: e.target.value })}>
                <option value="">—</option>
                {GUARDIAN_RELATIONS.map((r) => (
                  <option key={r} value={r}>
                    {t(`relations.${r}`)}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cs-lang">{t('consent.language')}</Label>
          <select id="cs-lang" className={selectCls} value={value.language} onChange={(e) => set({ language: e.target.value as 'en' | 'hi' })}>
            <option value="hi">{t('consent.hindi')}</option>
            <option value="en">{t('consent.english')}</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cs-file">{t('consent.form')}</Label>
          <FileField id="cs-file" purpose="attachment" entity="beneficiary_consents" value={value.file} onChange={(f) => set({ file: f })} accept="image/*,application/pdf" />
        </div>
      </div>
    </fieldset>
  );
}
