/** The permissions themselves are rows in public.permissions. Their keys look like `module.entity.verb`. */
export const ALL = '*';

/** True when a permission set includes `perm`; '*' means every permission. */
export function hasPermission(set: readonly string[] | null | undefined, perm: string): boolean {
  if (!set) return false;
  return set.includes(ALL) || set.includes(perm);
}
