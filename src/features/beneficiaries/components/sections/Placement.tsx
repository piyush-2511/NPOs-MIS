'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'preferred_sector', type: 'text' },
  { key: 'preferred_location', type: 'text' },
  { key: 'willing_to_migrate', type: 'boolean' },
  { key: 'expected_salary', type: 'number' },
  { key: 'history', type: 'rows', columns: [
    { key: 'employer', type: 'text' },
    { key: 'role', type: 'text' },
    { key: 'joined_on', type: 'date' },
    { key: 'left_on', type: 'date' },
    { key: 'monthly_salary', type: 'number' },
  ] },
];

export function PlacementSection(props: SectionProps) {
  return <SectionForm section="placement" fields={FIELDS} props={props} />;
}
