import { z } from 'zod';

const uuid = z.string().uuid('invalid');
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'dateInvalid');
const box = (max = 2000) => z.string().trim().max(max, 'tooLong').optional().or(z.literal(''));

export const CONSENT = ['yes', 'no', 'not_asked'] as const;
export const MAX_THEMES = 3;
export const MAX_PHOTOS_PER_REPORT = 20;
export const MAX_DOWNLOAD = 500;

export const reportSchema = z.object({
  clientKey: uuid,
  programId: uuid,
  placeId: uuid,
  activityType: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, 'invalid'),
  activityId: uuid.optional().or(z.literal('')),
  reportDate: date,
  themeKeys: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,40}$/)).min(1, 'themesRequired').max(MAX_THEMES, 'themesTooMany'),
  whatHappened: z.string().trim().min(5, 'whatShort').max(2000, 'tooLong'),
  problemSeen: box(),
  whoAffected: box(),
  result: box(),
  language: z.enum(['en', 'hi']).default('hi'),
});
export type ReportInput = z.input<typeof reportSchema>;

export const photoSchema = z.object({
  reportId: uuid,
  clientKey: uuid,
  fileId: uuid,
  thumbFileId: uuid,
  consent: z.enum(CONSENT),
  childrenPresent: z.boolean(),
  beneficiaryId: uuid.optional().nullable(),
  caption: z.string().trim().max(300, 'tooLong').optional().default(''),
  takenAt: z.string().datetime({ offset: true }).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  width: z.number().int().min(1).max(10000).optional().nullable(),
  height: z.number().int().min(1).max(10000).optional().nullable(),
});

const boxes = z.object({
  what_happened: z.string().trim().min(1, 'required').max(2000, 'tooLong'),
  problem_seen: z.string().trim().max(2000, 'tooLong'),
  who_affected: z.string().trim().max(2000, 'tooLong'),
  result: z.string().trim().max(2000, 'tooLong'),
});
export const reviewSchema = z.discriminatedUnion('decision', [
  z.object({ reportId: uuid, decision: z.literal('accept'), report: z.object({ en: boxes, hi: boxes.optional(), headline: z.string().max(120).optional() }) }),
  z.object({ reportId: uuid, decision: z.literal('reject') }),
]);

export const photoEditSchema = z.object({
  photoId: uuid,
  consent: z.enum(CONSENT),
  childrenPresent: z.boolean(),
  caption: z.string().trim().max(300, 'tooLong').optional().default(''),
  beneficiaryId: uuid.optional().nullable(),
});
export const archiveSchema = z.object({ photoIds: z.array(uuid).min(1).max(200) });
export const linkSchema = z.object({ photoIds: z.array(uuid).min(1).max(200), activityId: uuid });
export const unlinkSchema = z.object({ photoId: uuid, activityId: uuid });
export const listTypeSchema = z.object({
  kind: z.enum(['activity', 'theme']),
  id: uuid.optional(),
  key: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/, 'keyInvalid'),
  nameEn: z.string().trim().min(2, 'nameShort').max(80, 'tooLong'),
  nameHi: z.string().trim().max(80, 'tooLong').optional().or(z.literal('')),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'colorInvalid'),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(1000).default(100),
});
export const downloadSchema = z.object({ photoIds: z.array(uuid).min(1).max(MAX_DOWNLOAD, 'tooMany') });
export const scopeIdSchema = z.object({ id: uuid });
export const activitySearchSchema = z.object({ q: z.string().max(80), programId: uuid.optional() });
