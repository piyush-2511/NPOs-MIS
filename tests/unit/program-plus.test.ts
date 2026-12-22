import { describe, expect, it } from 'vitest';
import { questionMax, scoreAnswers, validateTool, type Question } from '@/lib/program/assessment-score';
import { currentValue, periodOf, progressPct, recentPeriods, trackStatus } from '@/lib/program/indicators';

const tool: Question[] = [
  { key: 'measure', label_en: 'Takes measurements', type: 'scale', min: 1, max: 5, required: true },
  { key: 'machine', label_en: 'Uses the machine safely', type: 'yes_no', max: 2 },
  { key: 'level', label_en: 'Finishing', type: 'select', options: [{ key: 'none', label_en: 'None', score: 0 }, { key: 'basic', label_en: 'Basic', score: 1 }, { key: 'neat', label_en: 'Neat', score: 3 }], weight: 2 },
];

describe('assessment scoring', () => {
  it('works out maxima per question type', () => {
    expect(tool.map(questionMax)).toEqual([4, 2, 6]);
  });
  it('scores and reports missing required answers', () => {
    expect(scoreAnswers(tool, { measure: 5, machine: 'yes', level: 'neat' })).toEqual({ score: 12, max: 12, pct: 100, missing: [] });
    expect(scoreAnswers(tool, { measure: 3, machine: false, level: 'basic' })).toMatchObject({ score: 4, pct: 33.33 });
    expect(scoreAnswers(tool, {}).missing).toEqual(['measure']);
    expect(scoreAnswers(tool, { measure: 99 }).score).toBe(4);
  });
  it('validates tool definitions', () => {
    expect(validateTool(tool)).toEqual([]);
    expect(validateTool([])).toEqual(['empty']);
    expect(validateTool([{ key: 'a', label_en: 'A', type: 'scale', min: 5, max: 5 }, { key: 'a', label_en: '', type: 'select' }])).toEqual(['range:a', 'duplicate:a', 'label:a', 'options:a']);
  });
});

describe('results framework', () => {
  it('uses financial-year periods', () => {
    expect(periodOf('quarterly', '2026-05-10')).toEqual({ key: '2026-Q1', start: '2026-04-01', end: '2026-06-30' });
    expect(periodOf('quarterly', '2027-02-10')).toEqual({ key: '2026-Q4', start: '2027-01-01', end: '2027-03-31' });
    expect(periodOf('half_yearly', '2026-11-01').key).toBe('2026-H2');
    expect(periodOf('monthly', '2026-02-14')).toEqual({ key: '2026-02', start: '2026-02-01', end: '2026-02-28' });
    expect(recentPeriods('quarterly', '2026-10-25', 3).map((p) => p.key)).toEqual(['2026-Q1', '2026-Q2', '2026-Q3']);
  });
  it('measures progress both ways', () => {
    expect(progressPct(0, 200, 45)).toBe(22.5);
    expect(progressPct(40, 10, 25)).toBe(50);
    expect(progressPct(0, 100, null)).toBeNull();
  });
  it('compares progress with time elapsed', () => {
    expect(trackStatus(50, '2026-04-01', '2027-03-31', '2026-10-01')).toBe('on_track');
    expect(trackStatus(30, '2026-04-01', '2027-03-31', '2026-10-01')).toBe('at_risk');
    expect(trackStatus(10, '2026-04-01', '2027-03-31', '2026-10-01')).toBe('off_track');
    expect(trackStatus(100, null, null, '2026-10-01')).toBe('achieved');
    expect(trackStatus(null, null, null, '2026-10-01')).toBe('no_data');
  });
  it('adds counts but not percentages', () => {
    const v = [{ period_start: '2026-04-01', value: 10 }, { period_start: '2026-07-01', value: 15 }];
    expect(currentValue('number', v, true)).toBe(25);
    expect(currentValue('percent', v, true)).toBe(15);
  });
});
