/** Working days, for the pages. The database counts leave and pay with the same rule (app.is_day_off). */
export type Holiday = { day: string; kind: string; branch_id: string | null };
export type Mark = 'present' | 'late' | 'half_day' | 'absent';
export const MARKS: Mark[] = ['present', 'late', 'half_day', 'absent'];

/** 1 is Monday, 7 is Sunday. */
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() || 7;
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const monthDays = (month: string) => Array.from({ length: new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
export const isMonth = (v: unknown): v is string => typeof v === 'string' && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);
export const isDay = (v: unknown): v is string => typeof v === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.slice(0, 10) === v;

/** "weekly", "holiday" or false. An optional holiday is a working day. */
export function dayOff(day: string, branchId: string, holidays: Holiday[], weeklyOff: number[]): 'weekly' | 'holiday' | false {
  if (holidays.some((h) => h.day === day && h.kind !== 'optional' && (!h.branch_id || h.branch_id === branchId))) return 'holiday';
  return weeklyOff.includes(weekday(day)) ? 'weekly' : false;
}

export type LeaveSpan = { employee_id: string; starts_on: string; ends_on: string; half_day: boolean; every_day: boolean };
export type Cell = Mark | 'leave' | 'half_leave' | 'weekly' | 'holiday' | 'none' | 'outside';
export type Counts = { present: number; late: number; half_day: number; absent: number; leave: number; unmarked: number };
type Person = { id: string; branch_id: string; joined_on: string; left_on: string | null };

/** One row of the monthly register. Days that are not here yet, or before joining, count nowhere. */
export function registerRow(p: Person, days: string[], marks: Map<string, string>, leave: LeaveSpan[], holidays: Holiday[], weeklyOff: number[], today: string) {
  const counts: Counts = { present: 0, late: 0, half_day: 0, absent: 0, leave: 0, unmarked: 0 };
  const cells = days.map((day): Cell => {
    if (day < p.joined_on || (p.left_on && day > p.left_on)) return 'outside';
    const off = dayOff(day, p.branch_id, holidays, weeklyOff);
    const on = leave.find((l) => l.employee_id === p.id && l.starts_on <= day && l.ends_on >= day && (l.every_day || !off));
    const mark = marks.get(`${p.id} ${day}`) as Mark | undefined;
    if (on) {
      counts.leave += on.half_day ? 0.5 : 1;
      if (!on.half_day) return 'leave';
      if (mark) counts[mark]++;
      return 'half_leave';
    }
    // Someone who worked on a day off is counted as present; an absence on a day off means nothing.
    if (mark && !(off && mark === 'absent')) {
      counts[mark]++;
      return mark;
    }
    if (off) return off;
    if (day <= today) counts.unmarked++;
    return 'none';
  });
  return { cells, counts };
}
