import { z } from 'zod';
import { date, id } from '@/lib/forms/zod';

export const GROUPS = ['category', 'program', 'party', 'source', 'person'] as const;
const period = { from: date, to: date };

export const reportFileSchema = z.object({ ...period, what: z.enum(['groups', 'months']), group: z.enum(GROUPS), pending: z.boolean(), format: z.enum(['xlsx', 'csv', 'pdf']) });
export const statementSchema = z.object({ ...period, person: id });
