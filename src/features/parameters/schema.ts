import { z } from 'zod';
import { id, name, optional, tick } from '@/lib/forms/zod';

export const COUNTS_AS = ['person', 'group', 'place', 'other'] as const;
export const STORAGE = ['single', 'list', 'main'] as const;
export const FIELD_TYPES = ['text', 'long_text', 'number', 'money', 'date', 'yes_no', 'choice', 'multi_choice', 'phone', 'email', 'last4', 'file', 'branch', 'staff'] as const;
/** Setup tables that can be switched on or off and put in order. */
export const SETUP_TABLES = ['record_types', 'lookup_values', 'form_sections', 'form_fields'] as const;
export type SetupTable = (typeof SETUP_TABLES)[number];
export const isChoice = (type: string) => type === 'choice' || type === 'multi_choice';
export const isNumber = (type: string) => type === 'number' || type === 'money';

const entity = z.string().regex(/^[a-z_]{2,40}$/, 'invalid');
/** No types ticked means: shown for every type. */
const types = z.array(id).max(100);
const limit = z.union([z.literal('').transform(() => null), z.coerce.number('numberInvalid')]).nullish().transform((v) => v ?? null);

export const typeSchema = z.object({ id: id.optional(), entity, name: name(1, 80), name_hi: optional(80), counts_as: z.enum(COUNTS_AS, 'required') });
export const statusSchema = z.object({ table: z.enum(SETUP_TABLES), id, active: z.boolean() });
export const sortSchema = z.object({ table: z.enum(SETUP_TABLES), ids: z.array(id).min(1).max(1000) });
export const sectionSchema = z.object({
  id: id.optional(), entity, name: name(1, 80), name_hi: optional(80), storage: z.enum(STORAGE).optional(), is_private: tick, types,
});
export const fieldSchema = z
  .object({
    id: id.optional(), entity, section_id: id, label: name(1, 120), label_hi: optional(120), help: optional(300),
    type: z.enum(FIELD_TYPES).optional(),
    /** The id of a list, or 'new' with the name of the new list. */
    list_id: z.union([id, z.literal('new'), z.literal('')]).optional(),
    list_name: optional(80),
    min_value: limit, max_value: limit, required: tick, searchable: tick, show_in_list: tick, types,
  })
  .refine((v) => v.id || v.type, { path: ['type'], message: 'required' })
  .refine((v) => v.id || !v.type || !isChoice(v.type) || v.list_id, { path: ['list_id'], message: 'required' })
  .refine((v) => v.list_id !== 'new' || v.list_name, { path: ['list_name'], message: 'required' })
  .refine((v) => v.min_value === null || v.max_value === null || v.min_value <= v.max_value, { path: ['max_value'], message: 'maxBelowMin' });
export const listSchema = z.object({ id: id.optional(), name: name(1, 80), name_hi: optional(80) });
export const valueSchema = z.object({
  id: id.optional(), list_id: id, label: name(1, 160), label_hi: optional(160), code: optional(20), behaviour: optional(40),
});
export const seriesSchema = z
  .object({
    key: z.string().regex(/^[a-z0-9_]{1,80}$/, 'invalid'),
    pattern: z.string().trim().toUpperCase().max(40, 'nameLong')
      .refine((p) => p.includes('{N}') && !/[{}]/.test(p.replaceAll('{BRANCH}', '').replaceAll('{FY}', '').replaceAll('{N}', '')), 'patternInvalid'),
    digits: z.coerce.number('numberInvalid').int('numberInvalid').min(1, 'digitsInvalid').max(10, 'digitsInvalid'),
    restart_yearly: tick,
    next_value: z.coerce.number('numberInvalid').int('numberInvalid').min(1, 'numberInvalid').max(9_999_999_999, 'numberInvalid'),
  })
  .refine((v) => !v.restart_yearly || v.pattern.includes('{FY}'), { path: ['pattern'], message: 'patternNeedsYear' });
