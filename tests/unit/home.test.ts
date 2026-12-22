import { describe, expect, it } from 'vitest';
import { menuFor, openPages } from '@/config/modules';
import { DASHBOARD, openTiles, tileHref } from '@/features/dashboard/tiles';
import { periodRange, readPeriodName } from '@/features/program-dashboards/period';
import { openKinds } from '@/features/search/kinds';
import { mustHaves } from '@/lib/governance/status';
import en from '@/messages/en/home.json';

describe('periods', () => {
  it('has weeks from Monday to Sunday', () => {
    expect(periodRange('week', '2026-12-22')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(periodRange('week', '2026-12-27')).toEqual({ from: '2026-12-21', to: '2026-12-27' });
    expect(periodRange('week', '2027-01-01')).toEqual({ from: '2026-12-28', to: '2027-01-03' });
  });
  it('uses the financial year of the NGO', () => {
    expect(periodRange('year', '2027-02-10')).toEqual({ from: '2026-04-01', to: '2027-03-31' });
    expect(periodRange('lastYear', '2027-02-10')).toEqual({ from: '2025-04-01', to: '2026-03-31' });
    expect(periodRange('year', '2026-12-22', undefined, undefined, 1)).toEqual({ from: '2026-01-01', to: '2026-12-31' });
    expect(periodRange('year', '2028-02-10', undefined, undefined, 3)).toEqual({ from: '2027-03-01', to: '2028-02-29' });
  });
  it('ignores a period it does not know', () => {
    expect(readPeriodName('decade', 'month')).toBe('month');
    expect(readPeriodName('week', 'month')).toBe('week');
  });
});

describe('what a person sees', () => {
  const field = ['program.beneficiary.view'];
  it('has the dashboard only with a module besides Admin', () => {
    expect(menuFor(field).map((m) => m.id)).toEqual(['home', 'dashboard', 'program']);
    expect(menuFor(['admin.users']).map((m) => m.id)).toEqual(['home', 'admin']);
  });
  it('counts only what the person can open', () => {
    expect(openTiles(openPages(field)).flatMap((g) => g.tiles.map((x) => x.key))).toEqual(['beneficiaries', 'goal_sheets']);
    expect(openTiles(openPages([]))).toEqual([]);
  });
  it('searches only what the person can open', () => {
    expect(openKinds(openPages(field), ['program']).map((k) => k.kind)).toEqual(['beneficiary']);
    // Everyone may read the policies for all and open their own claims.
    expect(openKinds(openPages(field), ['program', 'finance', 'governance']).map((k) => k.kind)).toEqual(['beneficiary', 'claim', 'policy']);
  });
  it('opens a program where the person may see it', () => {
    const at = (p: string[]) => openKinds(openPages(p), ['program', 'finance']).filter((k) => k.kind === 'program').map((k) => k.href('1'));
    expect(at(['program.program.view', 'finance.view'])).toEqual(['/program/programs/1']);
    expect(at(['finance.view'])).toEqual(['/finance/budgets/1']);
  });
  it('writes words into an address safely', () => {
    const board = openKinds(openPages(['governance.view']), ['governance']).find((k) => k.kind === 'board')!;
    expect(board.href('A & B')).toBe('/governance/board?q=A%20%26%20B');
  });
});

describe('dashboard numbers', () => {
  it('lead to the same period', () => {
    const tile = (key: string) => DASHBOARD.flatMap((g) => g.tiles).find((x) => x.key === key)!;
    expect(tileHref(tile('goal_sheets'), '2026-04-01', '2026-06-30')).toBe('/program/goal-sheets?f_mine=0&f_on_from=2026-04-01&f_on_to=2026-06-30');
    expect(tileHref(tile('income'), '2026-04-01', '2026-06-30')).toBe('/finance/reports?from=2026-04-01&to=2026-06-30');
  });
  it('all have a name', () => {
    for (const x of DASHBOARD.flatMap((g) => g.tiles)) expect(en.dash.tiles).toHaveProperty(x.key);
    for (const k of openKinds(new Set(['/program/beneficiaries']), [])) expect(en.search.kinds).toHaveProperty(k.kind);
  });
});

describe('papers an NGO must have', () => {
  it('leaves out hidden papers and those not needed', () => {
    const p = (must_have: boolean, result: string, active = true) => ({ must_have, result, active });
    expect(mustHaves([p(true, 'yes'), p(true, 'partly'), p(true, 'no'), p(true, 'not_needed'), p(true, 'yes', false), p(false, 'yes')])).toEqual({ have: 1, all: 3 });
  });
});
