import { describe, expect, it } from 'vitest';
import { addDays, dayOff, isDay, isMonth, monthDays, registerRow, weekday } from '@/lib/hr/calendar';

const holidays = [{ day: '2026-10-02', kind: 'national', branch_id: null }, { day: '2026-10-20', kind: 'festival', branch_id: 'b2' }, { day: '2026-10-21', kind: 'optional', branch_id: null }];

describe('working days', () => {
  it('knows weekdays and months', () => {
    expect(weekday('2026-10-04')).toBe(7);
    expect(weekday('2026-10-05')).toBe(1);
    expect(monthDays('2028-02')).toHaveLength(29);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('refuses dates that do not exist', () => {
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('2026-02-28')).toBe(true);
    expect(isMonth('2026-13')).toBe(false);
  });
  it('counts weekly offs and the holidays of the branch, but not optional ones', () => {
    expect(dayOff('2026-10-02', 'b1', holidays, [7])).toBe('holiday');
    expect(dayOff('2026-10-04', 'b1', holidays, [7])).toBe('weekly');
    expect(dayOff('2026-10-20', 'b1', holidays, [7])).toBe(false);
    expect(dayOff('2026-10-20', 'b2', holidays, [7])).toBe('holiday');
    expect(dayOff('2026-10-21', 'b1', holidays, [7])).toBe(false);
  });
});

describe('register', () => {
  const person = { id: 'e', branch_id: 'b1', joined_on: '2026-10-05', left_on: null };
  const days = ['2026-10-01', '2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-11', '2026-10-12', '2026-10-13'];
  const marks = new Map([['e 2026-10-05', 'present'], ['e 2026-10-06', 'late'], ['e 2026-10-07', 'absent'], ['e 2026-10-08', 'absent'], ['e 2026-10-09', 'half_day'], ['e 2026-10-11', 'absent']]);
  const leave = [{ employee_id: 'e', starts_on: '2026-10-08', ends_on: '2026-10-08', half_day: false, every_day: false }, { employee_id: 'e', starts_on: '2026-10-09', ends_on: '2026-10-09', half_day: true, every_day: false }];
  it('puts leave before an absence and ignores marks on days off', () => {
    const { cells, counts } = registerRow(person, days, marks, leave, holidays, [7], '2026-10-12');
    expect(cells).toEqual(['outside', 'present', 'late', 'absent', 'leave', 'half_leave', 'weekly', 'none', 'none']);
    expect(counts).toEqual({ present: 1, late: 1, half_day: 1, absent: 1, leave: 1.5, unmarked: 1 });
  });
  it('counts long leave on days off as well', () => {
    const { cells } = registerRow(person, ['2026-10-11'], new Map(), [{ ...leave[0]!, starts_on: '2026-10-01', ends_on: '2026-10-31', every_day: true }], holidays, [7], '2026-10-31');
    expect(cells).toEqual(['leave']);
  });
});
