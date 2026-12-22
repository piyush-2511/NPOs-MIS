import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const optText = (max: number) => z.string().trim().max(max, 'tooLong').optional().or(z.literal(''));
const count = z.coerce.number().int().min(0, 'countInvalid').max(100000, 'countInvalid').optional();

export const ACTIVITY_STATUSES = ['planned', 'done', 'cancelled'] as const;

export const activitySchema = z
  .object({
    activityId: uuid.optional(),
    name: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
    programId: uuid,
    branchId: uuid.optional().or(z.literal('')),
    providerId: uuid.optional().or(z.literal('')),
    departmentKey: z.string().regex(/^[a-z0-9][a-z0-9_]{0,59}$/).optional().or(z.literal('')),
    activityType: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, 'invalid'),
    startDate: date,
    endDate: date.optional().or(z.literal('')),
    placeId: uuid.optional().or(z.literal('')),
    donorRef: optText(160),
    description: optText(4000),
    status: z.enum(ACTIVITY_STATUSES).default('planned'),
    maleCount: count,
    femaleCount: count,
    otherCount: count,
    documentIds: z.array(uuid).max(20).default([]),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { message: 'endBeforeStart', path: ['endDate'] });

export const participantsSchema = z.object({
  activityId: uuid,
  add: z.array(uuid).max(1000).default([]),
  remove: z.array(uuid).max(1000).default([]),
});
export const exportActivitiesSchema = z.object({ format: z.enum(['csv', 'xlsx', 'pdf']), query: z.string().max(2000).default('') });
