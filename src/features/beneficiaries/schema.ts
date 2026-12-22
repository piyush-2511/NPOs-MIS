import { z } from 'zod';
import { isValidAadhaar } from '@/lib/program/dedupe';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const optText = (max: number) => z.string().trim().max(max, 'tooLong').optional().or(z.literal(''));

export const SEXES = ['female', 'male', 'other'] as const;
export const BENEFICIARY_STATUSES = ['active', 'inactive', 'exited', 'deceased'] as const;
export const CONSENT_STATUSES = ['given', 'guardian_given', 'withdrawn', 'missing'] as const;
export const GUARDIAN_RELATIONS = ['mother', 'father', 'grandparent', 'sibling', 'legal_guardian', 'other'] as const;
export const CONSENT_METHODS = ['signed_form', 'thumb_impression', 'verbal_recorded', 'digital'] as const;
export const CONSENT_ITEMS = ['data', 'photos', 'sharing', 'contact'] as const;
/** Bump when the consent wording changes; each record stores the version it was given under (DPDP). */
export const CONSENT_VERSION = '2026.10';
export const SECTIONS = ['education', 'demographics', 'disability', 'employment', 'social_benefits', 'medical', 'bank', 'skills', 'needs', 'placement'] as const;
export const SENSITIVE_SECTIONS = ['demographics', 'disability', 'medical'] as const;

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, '').replace(/^(91|0)(?=[6-9]\d{9}$)/, ''))
  .pipe(z.string().regex(/^([6-9]\d{9})?$/, 'phoneInvalid'));

export const consentSchema = z
  .object({
    items: z.object({ data: z.boolean(), photos: z.boolean(), sharing: z.boolean(), contact: z.boolean() }),
    givenBy: z.enum(['self', 'guardian']),
    guardianName: optText(120),
    guardianRelation: z.enum(GUARDIAN_RELATIONS).optional().or(z.literal('')),
    method: z.enum(CONSENT_METHODS),
    language: z.enum(['en', 'hi']).default('hi'),
    fileId: uuid.optional().or(z.literal('')),
  })
  .refine((v) => v.items.data, { message: 'dataConsentRequired', path: ['items'] })
  .refine((v) => v.givenBy === 'self' || !!v.guardianName, { message: 'guardianRequired', path: ['guardianName'] });

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'nameShort').max(120, 'tooLong'),
    sex: z.enum(SEXES),
    dob: date.optional().or(z.literal('')),
    ageYears: z.coerce.number().int().min(0).max(120).optional(),
    guardianName: optText(120),
    guardianRelation: z.enum(GUARDIAN_RELATIONS).optional().or(z.literal('')),
    phone: phone.optional().or(z.literal('')),
    placeId: uuid,
    address: optText(300),
    programId: uuid,
    branchId: uuid.optional().or(z.literal('')),
    aadhaar: z
      .string()
      .trim()
      .optional()
      .or(z.literal(''))
      .refine((v) => !v || isValidAadhaar(v), 'aadhaarInvalid'),
    photoFileId: uuid.optional().or(z.literal('')),
    consent: consentSchema,
    confirmDuplicate: z.boolean().default(false),
  })
  .refine((v) => !!v.dob || v.ageYears !== undefined, { message: 'dobOrAge', path: ['dob'] });
export type RegisterInput = z.input<typeof registerSchema>;

export const duplicateCheckSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  dob: date.optional().or(z.literal('')),
  ageYears: z.coerce.number().int().min(0).max(120).optional(),
  phone: phone.optional().or(z.literal('')),
  aadhaar: z.string().trim().optional().or(z.literal('')),
  excludeId: uuid.optional(),
});

export const updateSchema = z.object({
  beneficiaryId: uuid,
  fullName: z.string().trim().min(2, 'nameShort').max(120, 'tooLong'),
  sex: z.enum(SEXES),
  dob: date.optional().or(z.literal('')),
  dobEstimated: z.boolean().default(false),
  guardianName: optText(120),
  guardianRelation: z.enum(GUARDIAN_RELATIONS).optional().or(z.literal('')),
  phone: phone.optional().or(z.literal('')),
  primaryProgramId: uuid,
  branchId: uuid.optional().or(z.literal('')),
  status: z.enum(BENEFICIARY_STATUSES),
  photoFileId: uuid.optional().or(z.literal('')),
});

const value = z.union([z.string().max(2000), z.number(), z.boolean(), z.null(), z.array(z.string().max(200)).max(50)]);
const rowValue = z.record(z.string().regex(/^[a-z][a-z0-9_]{0,40}$/), z.union([z.string().max(500), z.number(), z.boolean(), z.null()]));
export const sectionSchema = z.object({
  beneficiaryId: uuid,
  section: z.enum(SECTIONS),
  data: z.record(z.string().regex(/^[a-z][a-z0-9_]{0,40}$/), z.union([value, z.array(rowValue).max(50)])),
  /** Bank only: the full account number, encrypted on the server; never sent back to the browser. */
  bankAccount: z
    .string()
    .trim()
    .regex(/^(\d{9,18})?$/, 'accountInvalid')
    .optional(),
});

export const beneficiaryIdSchema = z.object({ beneficiaryId: uuid });
export const addConsentSchema = z.intersection(z.object({ beneficiaryId: uuid }), consentSchema);
export const withdrawConsentSchema = z.object({ consentId: uuid, reason: z.string().trim().min(3, 'reasonRequired').max(300, 'tooLong') });
export const locationSchema = z.object({
  beneficiaryId: uuid,
  placeId: uuid,
  address: optText(300),
  fromDate: date,
  reason: optText(200),
});
export const enrolSchema = z.object({ beneficiaryId: uuid, programId: uuid, enrolledOn: date });
export const exitEnrolmentSchema = z.object({
  enrolmentId: uuid,
  status: z.enum(['completed', 'dropped']),
  exitedOn: date,
  reason: optText(300),
});
export const idCardSchema = z.object({ beneficiaryIds: z.array(uuid).min(1).max(200) });
export const ifscSchema = z.object({ ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'ifscInvalid') });
export const exportBeneficiariesSchema = z.object({ format: z.enum(['csv', 'xlsx', 'pdf']), query: z.string().max(2000).default('') });
