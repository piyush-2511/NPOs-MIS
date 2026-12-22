'use client';

import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'skills', type: 'rows', columns: [
    { key: 'skill', type: 'text' },
    { key: 'level', type: 'select', options: ['beginner', 'intermediate', 'skilled'], group: 'skill_level' },
    { key: 'certified', type: 'boolean' },
  ] },
  { key: 'trainings', type: 'rows', columns: [
    { key: 'course', type: 'text' },
    { key: 'provider', type: 'text' },
    { key: 'completed_on', type: 'date' },
  ] },
  { key: 'digital_literacy', type: 'select', options: ['none', 'basic', 'good'] },
  { key: 'interests', type: 'textarea', wide: true },
];

export function SkillsSection(props: SectionProps) {
  return <SectionForm section="skills" fields={FIELDS} props={props} />;
}
