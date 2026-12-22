'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

/** Government documents and schemes the person already has or is being helped to get. */
const FIELDS: FieldSpec[] = [
  { key: 'documents', type: 'multiselect', options: ['aadhaar', 'ration_card', 'voter_id', 'birth_certificate', 'caste_certificate', 'income_certificate', 'disability_certificate', 'bank_account', 'jan_dhan', 'abha'], group: 'documents' },
  { key: 'ration_card_type', type: 'select', options: ['aay', 'phh', 'apl', 'none'] },
  { key: 'schemes', type: 'rows', columns: [
    { key: 'scheme', type: 'text' },
    { key: 'status', type: 'select', options: ['receiving', 'applied', 'eligible', 'rejected'], group: 'scheme_status' },
    { key: 'since', type: 'date' },
  ] },
  { key: 'notes', type: 'textarea', wide: true },
];

export function SocialBenefitsSection(props: SectionProps) {
  return <SectionForm section="social_benefits" fields={FIELDS} props={props} />;
}
