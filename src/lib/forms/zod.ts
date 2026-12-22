import { z } from 'zod';

/** Building blocks for form rules. Messages are text keys under `admin.errors`. */
export const id = z.string().uuid('invalid');
export const name = (min: number, max: number) => z.string().trim().min(min, min > 1 ? 'nameShort' : 'required').max(max, 'nameLong');
/** A box that may stay empty. Empty is saved as null. */
export const optional = (max = 160) => z.string().trim().max(max, 'nameLong').transform((v) => v || null).nullish().transform((v) => v ?? null);
/** A choice that must be made. */
export const chosen = id.or(z.literal('')).refine((v) => v, 'required');
/** A choice that may stay empty. */
export const optionalId = z.union([z.literal('').transform(() => null), id]).nullish().transform((v) => v ?? null);
/** Amounts are typed as 1,25,000.50 or 125000.5 and saved as a number with at most two decimals. */
const typedNumber = (test: RegExp, message: string) =>
  z.union([z.string(), z.number()]).transform((v) => String(v).replace(/[,\s₹]/g, '')).pipe(z.string().min(1, 'required').regex(test, message)).transform(Number);
const PLAIN = /^\d{1,11}(\.\d{1,2})?$/;
export const amount = typedNumber(PLAIN, 'amountInvalid').refine((n) => n > 0, 'amountZero');
export const amountOrZero = typedNumber(PLAIN, 'amountInvalid');
/** May be below zero, such as the opening balance of an overdrawn account. */
export const signedAmount = typedNumber(/^-?\d{1,11}(\.\d{1,2})?$/, 'amountInvalid');
/** A whole number that may stay empty. */
export const wholeOrEmpty = z.string().trim().transform((v) => v.replace(/,/g, '')).refine((v) => /^\d{0,9}$/.test(v), 'numberInvalid').transform((v) => (v ? Number(v) : null));
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
export const optionalDate = z.union([z.literal('').transform(() => null), date]).nullish().transform((v) => v ?? null);
/** A tick box: ticked sends 'on', not ticked sends nothing. */
export const tick = z.union([z.literal('on'), z.boolean()]).optional().transform((v) => v === 'on' || v === true);
export const optionalEmail = optional(254).refine((v) => !v || z.string().email().safeParse(v).success, 'emailInvalid');
export const pinCode = optional(10).refine((v) => !v || /^[0-9A-Za-z -]{4,10}$/.test(v), 'pinInvalid');
export const phone = optional(60).refine((v) => !v || /^[0-9+()/, -]{5,60}$/.test(v), 'phoneInvalid');
export const address = {
  address_1: optional(), address_2: optional(), address_3: optional(), city: optional(80), district: optional(80),
  state: optional(80), country: optional(60), pin_code: pinCode, contact_person: optional(120), phone, fax: optional(60), email: optionalEmail,
};
