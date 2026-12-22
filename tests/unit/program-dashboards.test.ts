import { describe, expect, it } from 'vitest';
import { monthsBetween, periodRange } from '@/features/program-dashboards/period';
import { OTHER, byMonth, flatBars, genderSeries, splitByGender } from '@/features/program-dashboards/shape';
import type { CountRow } from '@/features/program-dashboards/queries';
import { goalSheetSchema } from '@/features/goal-sheets/schema';
import { opportunitySchema } from '@/features/placement/schema';

const row = (chart: string, a: string | null, b: string | null, n: number): CountRow => ({ chart, a, b, n });

describe('dashboard periods', () => {
  it('uses the April to March financial year', () => {
    expect(periodRange('year', '2026-12-22')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(periodRange('year', '2027-02-10')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(periodRange('lastYear', '2026-04-01')).toEqual({ from: '2025-04-01', to: '2026-03-31' });
  });
  it('knows the month and quarter, leap years included', () => {
    expect(periodRange('month', '2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(periodRange('quarter', '2026-12-22')).toEqual({ from: '2026-10-01', to: '2026-12-31' });
    expect(periodRange('quarter', '2026-04-01')).toEqual({ from: '2026-04-01', to: '2026-06-30' });
  });
  it('keeps chosen dates in order and ignores bad ones', () => {
    expect(periodRange('custom', '2026-12-22', '2026-11-30', '2026-01-01')).toEqual({ from: '2026-01-01', to: '2026-11-30' });
    expect(periodRange('custom', '2026-12-22', 'x', undefined)).toEqual({ from: '2026-04-01', to: '2026-12-22' });
  });
  it('lists the months of a period, across a new year', () => {
    expect(monthsBetween('2026-11-15', '2027-02-01')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthsBetween('2020-01-01', '2030-01-01')).toHaveLength(36);
  });
});

describe('dashboard charts', () => {
  it('shows up to four genders, and folds the rest into one', () => {
    const four = [row('g', 'u5', 'male', 3), row('g', 'u5', 'female', 5), row('g', 'u5', 'others', 1), row('g', 'u5', 'transgender', 1)];
    expect(genderSeries(four, 'g', 'b').keys).toEqual(['female', 'male', 'others', 'transgender']);
    const five = [...four, row('g', '5_15', 'third_gender', 1)];
    expect(genderSeries(five, 'g', 'b').keys).toEqual(['female', 'male', 'others', OTHER]);
    const blank = [row('g', 'u5', 'male', 3), row('g', 'u5', '', 2)];
    expect(genderSeries(blank, 'g', 'b').keys).toEqual(['male', OTHER]);
  });
  it('splits each group by gender and keeps the given order', () => {
    const rows = [row('age', '50p', 'male', 2), row('age', 'u5', 'female', 4), row('age', 'u5', 'male', 1), row('other', 'u5', 'male', 9)];
    const out = splitByGender(rows, 'age', ['u5', '5_15', '50p'], (a) => a);
    expect(out.keys).toEqual(['female', 'male']);
    expect(out.groups).toEqual([{ label: 'u5', values: [4, 1] }, { label: '5_15', values: [0, 0] }, { label: '50p', values: [0, 2] }]);
  });
  it('sorts flat bars largest first and fills empty months', () => {
    const bars = flatBars([row('s', 'a', null, 2), row('s', 'b', null, 8)], 's', (a) => a, String);
    expect(bars.map((b) => [b.id, b.percent])).toEqual([['b', 100], ['a', 25]]);
    expect(byMonth([row('m', '2026-05', null, 3)], 'm', ['2026-04', '2026-05'], (m) => m)).toEqual([{ label: '2026-04', values: [0] }, { label: '2026-05', values: [3] }]);
  });
});

describe('goal sheets and jobs', () => {
  const sheet = { beneficiary_id: '00000000-0000-4000-8000-000000000001', name: 'Year plan', starts_on: '2026-04-01', ends_on: '2027-03-31',
    owner_id: '00000000-0000-4000-8000-000000000002', status_id: '00000000-0000-4000-8000-000000000003', remarks: '' };
  it('needs at least one goal and reads empty numbers as none', () => {
    expect(goalSheetSchema.safeParse({ ...sheet, goals: [] }).success).toBe(false);
    const ok = goalSheetSchema.parse({ ...sheet, goals: [{ goal: 'Read a story book', measure: '', baseline: '', target: '1,000', achieved: '12.5' }] });
    expect(ok.goals[0]).toMatchObject({ baseline: null, target: 1000, achieved: 12.5 });
    expect(goalSheetSchema.safeParse({ ...sheet, goals: [{ goal: 'Read', measure: '', baseline: 'abc', target: '', achieved: '' }] }).success).toBe(false);
  });
  it('refuses a goal sheet that ends before it starts', () => {
    expect(goalSheetSchema.safeParse({ ...sheet, ends_on: '2026-01-01', goals: [{ goal: 'Read', measure: '', baseline: '', target: '', achieved: '' }] }).success).toBe(false);
  });
  it('checks the ages and experience a job asks for', () => {
    const base = { name: 'Store helper', code: 'J1', recruiter_id: sheet.owner_id, status_id: sheet.status_id, coordinator_id: sheet.owner_id, spoc_name: 'Asha', spoc_email: 'hr@example.org',
      spoc_phone: '+91 90000 00000', sector_id: sheet.status_id, role: 'Helper', description: '', positions: '3', location: 'Ranchi', valid_till: '2027-01-31', interview_location: '',
      starts_on: '2027-02-01', pay: '', remarks: '', min_education_id: '', gender_id: '', disability: '', min_age: '18', min_experience: '1.5' };
    expect(opportunitySchema.parse(base)).toMatchObject({ positions: 3, min_age: 18, min_experience: 1.5, needs_motorcycle: false });
    expect(opportunitySchema.safeParse({ ...base, min_age: '12' }).success).toBe(false);
    expect(opportunitySchema.safeParse({ ...base, min_experience: '1.55' }).success).toBe(false);
    expect(opportunitySchema.safeParse({ ...base, positions: '0' }).success).toBe(false);
  });
});
