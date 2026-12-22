import { describe, expect, it } from 'vitest';
import { agendaLines, filingState, isRenewed, readyPercent, registrationState, termState } from '@/lib/governance/status';

const today = '2026-12-22';
describe('dates of governance records', () => {
  it('knows the term of a board member', () => {
    expect(termState(today, '2027-01-01', null)).toBe('coming');
    expect(termState(today, '2020-01-01', null)).toBe('current');
    expect(termState(today, '2020-01-01', today)).toBe('soon');
    expect(termState(today, '2020-01-01', '2026-12-21')).toBe('past');
    expect(termState(today, '2020-01-01', '2027-04-21')).toBe('soon');
    expect(termState(today, '2020-01-01', '2027-04-22')).toBe('current');
  });
  it('knows when a registration ends', () => {
    expect([null, '2026-12-21', today, '2027-06-20', '2027-06-21'].map((d) => registrationState(today, d))).toEqual(['valid', 'expired', 'soon', 'soon', 'valid']);
    const old = { id: 'a', type_id: 't', valid_to: '2026-01-01' };
    expect(isRenewed(old, [old, { id: 'b', type_id: 't', valid_to: null }])).toBe(true);
    expect(isRenewed(old, [old, { id: 'b', type_id: 'u', valid_to: null }])).toBe(false);
  });
  it('calls a filing overdue only from the day after', () => {
    expect(filingState(today, 'pending', today)).toBe('pending');
    expect(filingState(today, 'in_progress', '2026-12-21')).toBe('overdue');
    expect(filingState(today, 'filed', '2026-12-21')).toBe('filed');
  });
  it('counts partly as half and leaves out what is not needed', () => {
    expect(readyPercent(['yes', 'partly', 'no', 'not_needed'])).toBe(50);
    expect(readyPercent(['not_needed'])).toBe(100);
    expect(readyPercent(['yes', 'yes', 'no'])).toBe(67);
  });
  it('reads an agenda line by line, with or without numbers', () => {
    expect(agendaLines('1. Accounts\r\n\n - Budget 2026\n2) 3 new schools\n2027 plan')).toEqual(['Accounts', 'Budget 2026', '3 new schools', '2027 plan']);
  });
});
