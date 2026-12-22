import { z } from 'zod';
import { id, name, optional } from '@/lib/forms/zod';

export const roleSchema = z.object({ id: id.optional(), name: name(2, 60), description: optional(300) });
export const roleStatusSchema = z.object({ id, active: z.boolean() });
export const rolePermissionsSchema = z.object({ id, permissions: z.array(z.string().max(80)).max(300) });
