/** The first day of the financial year that a date falls in. `startMonth` is set under Admin, Organisation. */
export function yearStart(day: string, startMonth: number): string {
  const [y, m] = day.split('-').map(Number) as [number, number];
  return `${m < startMonth ? y - 1 : y}-${String(startMonth).padStart(2, '0')}-01`;
}
/** "2026-27", or just "2026" when the year starts in January. */
export function yearLabel(start: string): string {
  const y = Number(start.slice(0, 4));
  return start.slice(5, 7) === '01' ? String(y) : `${y}-${String((y + 1) % 100).padStart(2, '0')}`;
}
