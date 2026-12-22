import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');

export const BATCH_STATUSES = ['planned', 'running', 'completed', 'cancelled'] as const;

export const batchSchema = z
  .object({
    batchId: uuid.optional(),
    programId: uuid,
    code: z.string().trim().transform((v) => v.toUpperCase()).pipe(z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,23}$/, 'codeInvalid')),
    name: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
    branchId: uuid.optional().or(z.literal('')),
    placeId: uuid.optional().or(z.literal('')),
    facilitatorMemberId: uuid.optional().or(z.literal('')),
    startDate: date,
    endDate: date.optional().or(z.literal('')),
    capacity: z.coerce.number().int().min(1).max(5000).optional(),
    scheduleNote: z.string().trim().max(300, 'tooLong').optional().or(z.literal('')),
    minAttendancePct: z.coerce.number().int().min(0).max(100).default(75),
    status: z.enum(BATCH_STATUSES).default('planned'),
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { message: 'endBeforeStart', path: ['endDate'] });

export const membersSchema = z.object({ batchId: uuid, add: z.array(uuid).max(500).default([]), remove: z.array(uuid).max(500).default([]) });
export const completeSchema = z.object({ batchId: uuid });
