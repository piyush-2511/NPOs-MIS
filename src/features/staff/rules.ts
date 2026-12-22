/** What the Users page may offer. The database checks the same rules again when something is saved. */
export type Access = { fullAccess: boolean; permissions: readonly string[] };

/** Nobody can give, or manage someone who has, more access than they have themselves. */
export function coversRole(me: Access, role: Access): boolean {
  return me.fullAccess || (!role.fullAccess && role.permissions.every((p) => me.permissions.includes(p)));
}

/** The modules in which a role can do something, e.g. 'program.beneficiary.view' belongs to 'program'. */
export function modulesOfRole(permissions: readonly string[]): string[] {
  return [...new Set(permissions.map((p) => p.split('.')[0]!))];
}
