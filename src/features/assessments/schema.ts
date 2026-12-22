import { z } from 'zod';

const uuid = z.string().uuid('invalid');
export const STAGES = ['baseline', 'midline', 'endline', 'follow_up'] as const;
export const Q_TYPES = ['scale', 'number', 'yes_no', 'select'] as const;

const option = z.object({ key: z.string().regex(/^[a-z0-9_]{1,30}$/), label_en: z.string().trim().min(1).max(80), label_hi: z.string().trim().max(80).optional().nullable(), score: z.number().min(0).max(1000) });
export const questionSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/, 'keyInvalid'),
  label_en: z.string().trim().min(1, 'required').max(200, 'tooLong'),
  label_hi: z.string().trim().max(200, 'tooLong').optional().nullable(),
  type: z.enum(Q_TYPES),
  min: z.number().min(0).max(1000).optional(),
  max: z.number().min(0).max(1000).optional(),
  weight: z.number().min(0).max(100).optional(),
  required: z.boolean().optional(),
  options: z.array(option).max(20).optional(),
});
export const toolSchema = z.object({
  toolId: uuid.optional(),
  name: z.string().trim().min(2, 'nameShort').max(160, 'tooLong'),
  description: z.string().trim().max(1000, 'tooLong').optional().or(z.literal('')),
  programId: uuid.optional().or(z.literal('')),
  higherIsBetter: z.boolean().default(true),
  active: z.boolean().default(true),
  questions: z.array(questionSchema).min(1, 'questionsRequired').max(100, 'tooMany'),
});
export const recordSchema = z.object({
  toolId: uuid,
  beneficiaryId: uuid,
  programId: uuid.optional().or(z.literal('')),
  stage: z.enum(STAGES),
  assessedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid'),
  answers: z.record(z.string(), z.union([z.string().max(200), z.number(), z.boolean(), z.null()])),
  notes: z.string().trim().max(2000, 'tooLong').optional().or(z.literal('')),
});
