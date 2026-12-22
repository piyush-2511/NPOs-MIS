import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const optText = (max: number) => z.string().trim().max(max, 'tooLong').optional().or(z.literal(''));

export const SERVICE_CATEGORIES = ['health', 'education', 'livelihood', 'nutrition', 'legal', 'counselling', 'therapy', 'assistive_device', 'documentation', 'other'] as const;
export const SERVICE_UNITS = ['session', 'visit', 'item', 'hour', 'day', 'kit'] as const;
export const PROVIDER_KINDS = ['staff', 'organisation', 'individual', 'government'] as const;
export const SERVICE_STATUSES = ['scheduled', 'availed', 'cancelled', 'rescheduled'] as const;
export const OUTCOME_RATINGS = ['improved', 'same', 'worse', 'not_assessed'] as const;
export const SESSION_STATUSES = ['planned', 'held', 'cancelled'] as const;
export const ATTENDANCE = ['present', 'absent', 'excused'] as const;
/** Bulk scheduling limit per action (larger lists: schedule by session). */
export const BULK_LIMIT = 500;

export const catalogueSchema = z.object({
  serviceId: uuid.optional(),
  code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase())
    .pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,19}$/, 'codeInvalid')),
  nameEn: z.string().trim().min(2, 'nameShort').max(120, 'tooLong'),
  nameHi: optText(120),
  category: z.enum(SERVICE_CATEGORIES),
  unit: z.enum(SERVICE_UNITS),
  description: optText(500),
  programIds: z.array(uuid).max(100).default([]),
  active: z.boolean().default(true),
});

export const providerSchema = z.object({
  providerId: uuid.optional(),
  name: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
  kind: z.enum(PROVIDER_KINDS),
  memberId: uuid.optional().or(z.literal('')),
  phone: z.string().trim().regex(/^(\+?[0-9 -]{8,16})?$/, 'phoneInvalid').optional(),
  email: z.string().trim().email('emailInvalid').optional().or(z.literal('')),
  serviceIds: z.array(uuid).max(200).default([]),
  active: z.boolean().default(true),
});

export const scheduleSchema = z.object({
  beneficiaryIds: z.array(uuid).min(1, 'pickPeople').max(BULK_LIMIT, 'tooMany'),
  programId: uuid,
  serviceId: uuid,
  providerId: uuid.optional().or(z.literal('')),
  scheduledOn: date,
  quantity: z.coerce.number().positive('quantityInvalid').max(10000).default(1),
  notes: optText(1000),
});

export const availSchema = z.object({
  scheduleId: uuid.optional(),
  beneficiaryId: uuid,
  programId: uuid,
  serviceId: uuid,
  providerId: uuid.optional().or(z.literal('')),
  availedOn: date,
  quantity: z.coerce.number().positive('quantityInvalid').max(10000).default(1),
  outcome: optText(2000),
  outcomeRating: z.enum(OUTCOME_RATINGS).optional().or(z.literal('')),
});

export const cancelSchema = z.object({ scheduleId: uuid, reason: z.string().trim().min(3, 'reasonRequired').max(300, 'tooLong') });
export const rescheduleSchema = z.object({ scheduleId: uuid, newDate: date, reason: optText(300) });

export const sessionSchema = z.object({
  sessionId: uuid.optional(),
  programId: uuid,
  serviceId: uuid,
  providerId: uuid.optional().or(z.literal('')),
  branchId: uuid.optional().or(z.literal('')),
  batchId: uuid.optional().or(z.literal('')),
  placeId: uuid.optional().or(z.literal('')),
  title: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
  sessionDate: date,
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'timeInvalid').optional().or(z.literal('')),
  capacity: z.coerce.number().int().min(1).max(10000).optional(),
  status: z.enum(SESSION_STATUSES).default('planned'),
  notes: optText(2000),
});

export const attendanceSchema = z.object({ sessionId: uuid, beneficiaryId: uuid, status: z.enum(ATTENDANCE) });
export const exportSchedulesSchema = z.object({
  format: z.enum(['csv', 'xlsx', 'pdf']),
  query: z.string().max(2000).default(''),
  view: z.enum(['all', 'scheduled', 'availed']).default('all'),
});
export const peopleSearchSchema = z.object({ q: z.string().trim().max(80), programId: uuid.optional() });
