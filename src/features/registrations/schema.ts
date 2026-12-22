import { z } from 'zod';
import { chosen, date, id, name, optional, optionalDate, optionalId } from '@/lib/forms/zod';

export const registrationSchema = z.object({ id: id.optional(), type_id: chosen, number: name(1, 80), valid_from: date, valid_to: optionalDate, file_id: optionalId, remarks: optional(1000) })
  .refine((v) => !v.valid_to || v.valid_to >= v.valid_from, { path: ['valid_to'], message: 'endBeforeStart' });
export const registrationRowSchema = z.object({ id });
