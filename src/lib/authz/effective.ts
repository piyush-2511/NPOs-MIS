export type PermissionInputs = {
  fullAccess: boolean;
  /** Permissions ticked for the person's role. */
  rolePermissions: readonly string[];
  /** Modules ticked for the person. */
  personModules: readonly string[];
  /** Modules switched on for the NGO. */
  orgModules: readonly string[];
  /** Every action the app knows, with its module. */
  catalogue: readonly { key: string; module: string }[];
};

/**
 * What a person may do: the NGO has the module, the person has the module, and their role has the permission.
 * A full-access admin has every permission in the NGO's modules. Mirrors app.orgs_can() in the database, which is the
 * real guard; this copy only decides what to show.
 */
export function effectivePermissions(i: PermissionInputs): string[] {
  return i.catalogue
    .filter((p) => i.orgModules.includes(p.module))
    .filter((p) => i.fullAccess || (i.personModules.includes(p.module) && i.rolePermissions.includes(p.key)))
    .map((p) => p.key);
}
