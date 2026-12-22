'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'status', type: 'select', options: ['in_school', 'dropped_out', 'never_enrolled', 'completed', 'not_applicable'] },
  { key: 'level', type: 'select', options: ['pre_primary', 'primary', 'upper_primary', 'secondary', 'higher_secondary', 'graduate', 'postgraduate', 'vocational', 'none'] },
  { key: 'class', type: 'text' },
  { key: 'school_name', type: 'text' },
  { key: 'school_type', type: 'select', options: ['government', 'private', 'aided', 'special', 'open'] },
  { key: 'medium', type: 'list', list: 'languages' },
  { key: 'udise_code', type: 'text' },
  { key: 'dropout_reason', type: 'text' },
  { key: 'notes', type: 'textarea', wide: true },
];

export function EducationSection(props: SectionProps) {
  return <SectionForm section="education" fields={FIELDS} props={props} />;
}
