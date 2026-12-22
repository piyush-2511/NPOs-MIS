'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

/** The 21 disabilities specified under the Rights of Persons with Disabilities Act, 2016. */
export const RPWD_CATEGORIES = [
  'blindness', 'low_vision', 'leprosy_cured', 'hearing_impairment', 'locomotor', 'dwarfism', 'intellectual', 'mental_illness',
  'autism', 'cerebral_palsy', 'muscular_dystrophy', 'chronic_neurological', 'specific_learning', 'multiple_sclerosis',
  'speech_language', 'thalassemia', 'haemophilia', 'sickle_cell', 'multiple_disabilities', 'acid_attack', 'parkinsons',
] as const;

const FIELDS: FieldSpec[] = [
  { key: 'has_disability', type: 'boolean' },
  { key: 'categories', type: 'multiselect', options: RPWD_CATEGORIES, group: 'rpwd' },
  { key: 'percentage', type: 'number' },
  { key: 'udid', type: 'text' },
  { key: 'certificate_issued_on', type: 'date' },
  { key: 'certificate_valid_till', type: 'date' },
  { key: 'assistive_devices', type: 'text', wide: true },
  { key: 'notes', type: 'textarea', wide: true },
];

export function DisabilitySection(props: SectionProps) {
  return (
    <SectionForm
      section="disability"
      fields={FIELDS}
      props={props}
      transform={(d) => ({
        ...d,
        has_disability: d.has_disability === true || (Array.isArray(d.categories) && d.categories.length > 0),
        percentage: typeof d.percentage === 'number' ? Math.min(100, Math.max(0, d.percentage)) : null,
        udid: typeof d.udid === 'string' ? d.udid.toUpperCase().replace(/\s/g, '') : null,
      })}
    />
  );
}
