import { z } from 'zod';
import { id, name, optional, tick } from '@/lib/forms/zod';

export const SECTIONS = ['about', 'registrations', 'board', 'money', 'team', 'work'] as const;
export const ANSWERS = ['yes', 'partly', 'no', 'not_needed'] as const;
/** An empty answer hands the question back to the app. */
export const answerSchema = z.object({ id, answer: z.union([z.literal('').transform(() => null), z.enum(ANSWERS)]) });
export const itemSchema = z.object({ id: id.optional(), section: z.enum(SECTIONS), label: name(2, 160), label_hi: optional(160), must_have: tick, note: optional(500), active: tick });
export const nothingSchema = z.object({});
