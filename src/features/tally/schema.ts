import { z } from 'zod';
import { date, id } from '@/lib/forms/zod';

/** `count` and `total` are what the person saw. The database refuses if an entry was changed meanwhile. */
export const exportSchema = z.object({ from: date, to: date, count: z.number().int().positive(), total: z.number().positive() });
export const unlockSchema = z.object({ id, reason: z.string().trim().min(5, 'noteNeeded').max(300, 'nameLong') });
export const tallyFileSchema = z.object({ id, file: z.enum(['ledgers', 'vouchers']), utf16: z.boolean() });
