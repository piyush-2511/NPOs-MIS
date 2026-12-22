import { z } from 'zod';
import { date, id, name, optionalId } from '@/lib/forms/zod';

export const AUDIENCES = ['organization', 'donor'] as const;

export const flashUpdateSchema = z
  .object({
    id: id.optional(),
    audience: z.enum(AUDIENCES, 'required'),
    branch_id: optionalId,
    department_id: optionalId,
    name: name(2, 120),
    starts_on: date,
    ends_on: date,
    description: z.string().trim().min(2, 'required').max(2000, 'nameLong'),
  })
  .refine((v) => v.ends_on >= v.starts_on, { path: ['ends_on'], message: 'endBeforeStart' });
export const flashStatusSchema = z.object({ id, active: z.boolean() });
