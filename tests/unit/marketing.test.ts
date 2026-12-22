import { describe, expect, it } from 'vitest';
import { isClosedPage, menuFor } from '@/config/modules';
import { addDays, daysBetween, daysUntil, lastDay, monthOf, moveMonth, weeksOf, type SpecialDay } from '@/features/content-calendar/month';
import { daySchema, postSchema } from '@/features/content-calendar/schema';
import { photoEditSchema, reportSchema, reviewSchema } from '@/features/photos/schema';
import { fileSize } from '@/lib/files/size';
import { buildZip, crc32, photoPaths, safeName } from '@/lib/media/zip';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('calendar', () => {
  it('starts each week on Monday', () => {
    const weeks = weeksOf('2026-12');
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it('moves over the end of a year and knows the last day', () => {
    expect([moveMonth('2026-12', 1), moveMonth('2026-01', -1), lastDay('2028-02'), lastDay('2027-02')]).toEqual(['2027-01', '2025-12', '2028-02-29', '2027-02-28']);
    expect([monthOf('2026-13', '2026-12-22'), monthOf('2027-03', '2026-12-22')]).toEqual(['2026-12', '2027-03']);
    expect([addDays('2026-12-30', 3), daysUntil('2026-12-22', '2027-01-26')]).toEqual(['2027-01-02', 35]);
  });
  it('repeats special days, except those with a year', () => {
    const day = (name: string, month: number, d: number, year: number | null = null, active = true): SpecialDay => ({ id: name, name, name_hi: null, month, day: d, year, active });
    const days = [day('Republic Day', 1, 26), day('Diwali', 11, 8, 2026), day('Leap', 2, 29), day('Off', 1, 1, null, false)];
    expect(daysBetween(days, '2026-11-01', '2028-03-01').map((d) => d.date)).toEqual(['2026-11-08', '2027-01-26', '2028-01-26', '2028-02-29']);
  });
  it('checks days and links', () => {
    expect(daySchema.safeParse({ name: 'Bad', month: '2', day: '30', year: '' }).success).toBe(false);
    expect(daySchema.parse({ name: 'Leap', month: '2', day: '29', year: '' }).year).toBeNull();
    expect(daySchema.safeParse({ name: 'Not leap', month: '2', day: '29', year: '2027' }).success).toBe(false);
    const post = { title: 'Post', publish_on: '', platform_id: id(1), format_id: id(2), status_id: id(3), stage_id: id(4), photos: [] };
    expect(postSchema.safeParse({ ...post, link: 'javascript:alert(1)' }).success).toBe(false);
    expect(postSchema.parse({ ...post, link: 'https://example.org/p/1' }).publish_on).toBeNull();
  });
});

describe('photo forms', () => {
  const report = { client_key: id(1), program_id: id(2), activity_type_id: id(3), event_on: '2026-12-01', what_happened: 'We cleaned it.', beneficiaries_count: '', themes: [] };
  it('needs a place, from the list or typed', () => {
    expect(reportSchema.safeParse(report).error?.issues[0]?.path).toEqual(['place_name']);
    expect(reportSchema.safeParse({ ...report, place_name: 'Kusumtola' }).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, place_id: id(4) }).success).toBe(true);
    expect(reportSchema.safeParse({ ...report, place_name: 'K', themes: [id(1), id(2), id(3), id(4)] }).success).toBe(false);
  });
  it('needs a reason to reject, and reads the children tick', () => {
    expect(reviewSchema.safeParse({ decision: 'reject', ids: [id(1)], reason: '' }).success).toBe(false);
    expect(reviewSchema.safeParse({ decision: 'approve', ids: [id(1)] }).success).toBe(true);
    expect(photoEditSchema.parse({ id: id(1), consent: 'yes', rating: '' })).toMatchObject({ children: false, rating: null });
    expect(photoEditSchema.parse({ id: id(1), consent: 'yes', rating: '4', children: 'on' })).toMatchObject({ children: true, rating: 4 });
  });
});

describe('download as folders', () => {
  it('makes names that every computer accepts, and no two the same', () => {
    expect([safeName('a/b:c*?'), safeName('CON'), safeName('  '), safeName('कुसुमटोला'), safeName('../..')]).toEqual(['a b c', 'CON_', 'Unknown', 'कुसुमटोला', 'Unknown']);
    const p = { program: 'Clean ponds', place: 'Barhi town, Barhi', activity: 'Field visit', date: '2026-12-01' };
    expect(photoPaths([p, p])).toEqual(['Clean ponds/Barhi town/2026-12-01_Barhi-town_Field-visit_001.jpg', 'Clean ponds/Barhi town/2026-12-01_Barhi-town_Field-visit_002.jpg']);
  });
  it('writes a real ZIP', async () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const b = new DataView(await buildZip([{ path: 'क/a.txt', data: new TextEncoder().encode('hello') }, { path: 'b.txt', data: new Uint8Array() }]).arrayBuffer());
    const end = b.byteLength - 22;
    expect([b.getUint32(0, true), b.getUint32(end, true), b.getUint16(end + 10, true)]).toEqual([0x04034b50, 0x06054b50, 2]);
    // The list of files starts exactly where the end record says.
    expect(b.getUint32(b.getUint32(end + 16, true), true)).toBe(0x02014b50);
    expect(b.getUint32(end + 12, true) + b.getUint32(end + 16, true)).toBe(end);
  });
  it('shows sizes for people', () => {
    expect([fileSize(0), fileSize(320 * 1024), fileSize(12.5 * 1024 ** 2), fileSize(10 * 1024 ** 3)]).toEqual(['0 KB', '320 KB', '12.5 MB', '10 GB']);
  });
});

describe('marketing menu', () => {
  it('gives a field worker only the upload page', () => {
    expect(menuFor(['marketing.photo.upload']).find((m) => m.id === 'marketing')?.pages?.map((p) => p.id)).toEqual(['marketing.upload']);
    expect(isClosedPage('/marketing/gallery')).toBe(false);
  });
});
