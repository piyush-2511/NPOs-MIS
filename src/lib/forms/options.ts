import type { SelectOption } from '@/components/patterns/Form';

/** Choices for a dropdown: switched-off ones are left out, except the one that is already saved. */
export const activeOptions = <T extends { id: string; active: boolean }>(list: readonly T[], label: (x: T) => string, current?: string | null): SelectOption[] =>
  list.filter((x) => x.active || x.id === current).map((x) => ({ value: x.id, label: label(x) }));
