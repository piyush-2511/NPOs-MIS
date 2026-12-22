import type { FlexField, FlexForm } from '@/lib/forms/flex-values';

/** Full years on `today`, or null when the date of birth is not known or only approximate. */
export function ageOf(data: Record<string, unknown>, today: string): number | null {
  const dob = data.date_of_birth;
  if (typeof dob !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const [y, m, d] = dob.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export const fieldByKey = (form: FlexForm, key: string): FlexField | undefined =>
  form.sections.flatMap((s) => s.fields).find((f) => f.key === key);

/** The label of a saved choice of the form, such as "Female" for "female". */
export function fieldLabel(form: FlexForm, key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  const f = fieldByKey(form, key);
  return f?.options.find((o) => o.value === value)?.label ?? String(value);
}
