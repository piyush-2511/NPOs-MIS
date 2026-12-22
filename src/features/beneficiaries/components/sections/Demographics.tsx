'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

/** Caste category, religion and languages are sensitive personal data: this section needs pii.medical.view. */
const FIELDS: FieldSpec[] = [
  { key: 'caste_category', type: 'select', options: ['gen', 'obc', 'ncl_obc', 'sc', 'st', 'not_stated'] },
  { key: 'caste', type: 'text' },
  { key: 'religion', type: 'list', list: 'religions' },
  { key: 'mother_tongue', type: 'list', list: 'languages' },
  { key: 'other_languages', type: 'list', list: 'languages', multiple: true },
  { key: 'marital_status', type: 'select', options: ['never_married', 'married', 'widowed', 'separated', 'divorced'] },
  { key: 'household_size', type: 'number' },
  { key: 'bpl', type: 'boolean' },
  { key: 'adopted', type: 'boolean' },
];

export function DemographicsSection(props: SectionProps) {
  return <SectionForm section="demographics" fields={FIELDS} props={props} />;
}
