/** Today's date in India as YYYY-MM-DD (all program dates are calendar dates in IST). */
export function todayIST(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now);
}

/** Financial-year start (1 April) for a date, as YYYY-MM-DD. */
export function fyStart(date: string): string {
  const y = Number(date.slice(0, 4));
  return `${Number(date.slice(5, 7)) >= 4 ? y : y - 1}-04-01`;
}
