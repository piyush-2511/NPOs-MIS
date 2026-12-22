import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const opt = (n: number) => z.string().trim().max(n, 'tooLong').optional().or(z.literal(''));

export const KINDS = ['government_scheme', 'csr', 'ngo', 'hospital', 'other'] as const;
export const REFERRAL_STATUSES = ['referred', 'applied', 'approved', 'received', 'rejected', 'closed'] as const;

export const externalSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2, 'nameShort').max(200, 'tooLong'),
  kind: z.enum(KINDS),
  department: opt(200),
  benefit: opt(500),
  eligibility: opt(1000),
  documentsNeeded: opt(500),
  url: z.string().trim().regex(/^(https?:\/\/.+)?$/, 'urlInvalid').optional(),
  contact: opt(200),
  active: z.boolean().default(true),
});
export const referSchema = z.object({
  beneficiaryIds: z.array(uuid).min(1, 'pickPeople').max(200, 'tooMany'),
  externalProgramId: uuid,
  programId: uuid.optional().or(z.literal('')),
  referredOn: date,
  followUpOn: date.optional().or(z.literal('')),
  notes: opt(2000),
});
export const referralUpdateSchema = z
  .object({
    referralId: uuid,
    status: z.enum(REFERRAL_STATUSES),
    applicationRef: opt(80),
    benefitValue: z.coerce.number().min(0).optional(),
    followUpOn: date.optional().or(z.literal('')),
    outcomeOn: date.optional().or(z.literal('')),
    notes: opt(2000),
  })
  .refine((v) => !['received', 'rejected'].includes(v.status) || !!v.outcomeOn, { message: 'outcomeDate', path: ['outcomeOn'] });
