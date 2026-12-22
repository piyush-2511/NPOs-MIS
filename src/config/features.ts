/** What this edition of ImpactOS Programs includes. Flip a flag off to hide an area for an installation. */
export const features = {
  programs: true,
  beneficiaries: true,
  services_and_sessions: true,
  activities: true,
  batches: true,
  assessments: true,
  results_framework: true, // indicators and milestones
  external_programs: true, // schemes and referrals
  case_notes: true,
  field_media: true,
  reports: true,
  platform_console_and_billing: true, // for hosting many NGOs on one installation
} as const;
export type FeatureKey = keyof typeof features;
