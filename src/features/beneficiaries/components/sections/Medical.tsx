'use client';

import { useTranslations } from 'next-intl';
import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'height_cm', type: 'number' },
  { key: 'weight_kg', type: 'number' },
  { key: 'blood_group', type: 'select', options: ['a_pos', 'a_neg', 'b_pos', 'b_neg', 'ab_pos', 'ab_neg', 'o_pos', 'o_neg', 'unknown'] },
  { key: 'allergies', type: 'text' },
  { key: 'conditions', type: 'textarea', wide: true },
  { key: 'medications', type: 'textarea', wide: true },
  { key: 'insurance', type: 'select', options: ['ayushman_bharat', 'state_scheme', 'private', 'none'] },
  { key: 'insurance_number', type: 'text' },
];

/** BMI is worked out from height and weight (shown here, stored on save). Sensitive: needs pii.medical.view. */
export function MedicalSection(props: SectionProps) {
  const t = useTranslations('program');
  return (
    <SectionForm
      section="medical"
      fields={FIELDS}
      props={props}
      extra={(d) => {
        const h = Number(d.height_cm);
        const w = Number(d.weight_kg);
        const bmi = h > 0 && w > 0 ? Math.round((w / (h / 100) ** 2) * 10) / 10 : null;
        return (
          <p className="rounded-lg bg-secondary px-3 py-2 text-sm sm:col-span-2" aria-live="polite">
            {t('file.medical.bmi')}: <span className="font-mono">{bmi ?? '—'}</span>
          </p>
        );
      }}
    />
  );
}
