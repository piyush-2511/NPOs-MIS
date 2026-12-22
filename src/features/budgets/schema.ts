import { z } from 'zod';
import { amount, id } from '@/lib/forms/zod';

export const headSchema = z.object({
  id: id.optional(),
  program_id: id,
  category_id: id.or(z.literal('')).refine((v) => v, 'required'),
  amount,
});
export const removeHeadSchema = z.object({ id });
export const fileSchema = z.object({ program: id, format: z.enum(['xlsx', 'pdf']) });
