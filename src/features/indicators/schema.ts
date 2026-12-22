import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');

export const SOURCES = ['manual', 'beneficiaries_enrolled', 'services_availed', 'people_served', 'activities_held', 'activity_participants', 'assessment_avg', 'assessment_improved_pct', 'referrals_received', 'batch_completed'] as const;
export const LEVELS = ['output', 'outcome', 'impact'] as const;
export const UNITS = ['number', 'percent', 'currency'] as const;
export const FREQS = ['monthly', 'quarterly', 'half_yearly', 'annual'] as const;
export const MILESTONE_STATUSES = ['planned', 'in_progress', 'achieved', 'delayed', 'dropped'] as const;
/** Sources whose values are averages or shares (not added across periods). */
export const NON_CUMULATIVE = new Set(['assessment_avg', 'assessment_improved_pct']);

export const indicatorSchema = z.object({
  indicatorId: uuid.optional(),
  programId: uuid,
  code: z.string().trim().transform((v) => v.toUpperCase()).pipe(z.string().regex(/^[A-Z0-9][A-Z0-9.-]{0,19}$/, 'codeInvalid')),
  name: z.string().trim().min(3, 'nameShort').max(300, 'tooLong'),
  level: z.enum(LEVELS),
  unit: z.enum(UNITS),
  direction: z.enum(['increase', 'decrease']),
  baseline: z.coerce.number().min(-1e12).max(1e12),
  target: z.coerce.number().min(-1e12).max(1e12),
  targetDate: date.optional().or(z.literal('')),
  frequency: z.enum(FREQS),
  source: z.enum(SOURCES),
  serviceId: uuid.optional().or(z.literal('')),
  toolId: uuid.optional().or(z.literal('')),
  disaggregateBySex: z.boolean().default(false),
  meansOfVerification: z.string().trim().max(500, 'tooLong').optional().or(z.literal('')),
});
export const valueSchema = z.object({
  indicatorId: uuid,
  periodDate: date,
  value: z.coerce.number().min(-1e12).max(1e12),
  valueFemale: z.coerce.number().min(0).optional(),
  valueMale: z.coerce.number().min(0).optional(),
  note: z.string().trim().max(500, 'tooLong').optional().or(z.literal('')),
});
export const computeSchema = z.object({ indicatorId: uuid, periods: z.number().int().min(1).max(12).default(4) });
export const milestoneSchema = z
  .object({
    milestoneId: uuid.optional(),
    programId: uuid,
    title: z.string().trim().min(3, 'nameShort').max(200, 'tooLong'),
    description: z.string().trim().max(2000, 'tooLong').optional().or(z.literal('')),
    dueDate: date,
    ownerMemberId: uuid.optional().or(z.literal('')),
    indicatorId: uuid.optional().or(z.literal('')),
    status: z.enum(MILESTONE_STATUSES),
    achievedOn: date.optional().or(z.literal('')),
    progressNote: z.string().trim().max(2000, 'tooLong').optional().or(z.literal('')),
  })
  .refine((v) => (v.status === 'achieved') === !!v.achievedOn, { message: 'achievedDate', path: ['achievedOn'] });
