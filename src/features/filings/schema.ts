import { z } from 'zod';
import { chosen, date, id, name, optional, optionalDate, optionalId } from '@/lib/forms/zod';

export const FILING_STATUS = ['pending', 'in_progress', 'filed'] as const;
export const filingSchema = z.object({
  id: id.optional(), type_id: chosen, period: name(2, 60), due_on: date, owner_id: chosen, status: z.enum(FILING_STATUS), filed_on: optionalDate, acknowledgement: optional(120), file_id: optionalId, remarks: optional(1000),
}).refine((v) => v.status !== 'filed' || v.filed_on, { path: ['filed_on'], message: 'required' });
export const filedSchema = z.object({ id, filed_on: date, acknowledgement: name(1, 120), file_id: optionalId });
export const filingRowSchema = z.object({ id });
export const filingSearchSchema = z.object({ query: z.string().max(2000) });
