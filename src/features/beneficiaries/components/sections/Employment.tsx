'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'status', type: 'select', options: ['employed', 'self_employed', 'unemployed', 'student', 'homemaker', 'retired', 'unable'] },
  { key: 'occupation', type: 'text' },
  { key: 'employer', type: 'text' },
  { key: 'monthly_income', type: 'number' },
  { key: 'household_income', type: 'number' },
  { key: 'work_type', type: 'select', options: ['agriculture', 'daily_wage', 'salaried', 'business', 'domestic', 'migrant', 'other'] },
  { key: 'notes', type: 'textarea', wide: true },
];

export function EmploymentSection(props: SectionProps) {
  return <SectionForm section="employment" fields={FIELDS} props={props} />;
}
