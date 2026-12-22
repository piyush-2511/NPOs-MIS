import { z } from 'zod';

export const NOTE_KINDS = ['note', 'home_visit', 'call', 'follow_up', 'incident'] as const;
export const noteSchema = z.object({
  beneficiaryId: z.string().uuid('invalid'),
  kind: z.enum(NOTE_KINDS),
  body: z.string().trim().min(2, 'required').max(4000, 'tooLong'),
  followUpOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid').optional().or(z.literal('')),
  confidential: z.boolean().default(false),
});
export const doneSchema = z.object({ noteId: z.string().uuid('invalid'), done: z.boolean() });
