'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { FieldError, selectClass } from '@/components/patterns/Form';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import type { StaffOptions } from '../queries';
import { modulesOfRole } from '../rules';
import type { AccessInput } from '../schema';

const givable = (o: StaffOptions, permissions: string[]) => {
  const wanted = modulesOfRole(permissions);
  return o.modules.filter((m) => m.canGive && wanted.includes(m.key)).map((m) => m.key);
};

/**
 * A new person starts with the role that has the least access, and the modules that role works in. The branch is filled
 * in only when there is no choice, so nobody gets a wrong branch by oversight.
 */
export function startingAccess(o: StaffOptions): AccessInput {
  const branches = o.branches.filter((b) => b.canGive);
  const role = o.roles.filter((r) => !r.fullAccess).sort((a, b) => a.permissions.length - b.permissions.length)[0];
  return {
    roleId: role?.id ?? '', modules: role ? givable(o, role.permissions) : [], allBranches: false, branchIds: [],
    mainBranchId: branches.length === 1 ? branches[0]!.id : null, departmentId: null,
  };
}

const toggle = (list: string[], id: string, on: boolean) => (on ? [...list, id] : list.filter((x) => x !== id));

type Props = {
  value: AccessInput;
  onChange: (v: AccessInput) => void;
  options: StaffOptions;
  errors: Record<string, string>;
  allowFullAccess?: boolean;
};

/** Role, modules, branches and department: the same for inviting, adding and editing a person. */
export function AccessFields({ value, onChange, options, errors, allowFullAccess = true }: Props) {
  const t = useTranslations('admin.staff');
  const id = useId();
  const set = (v: Partial<AccessInput>) => onChange({ ...value, ...v });
  const roles = options.roles.filter((r) => allowFullAccess || !r.fullAccess);
  const role = roles.find((r) => r.id === value.roleId);
  const roleModules = modulesOfRole(role?.permissions ?? []);
  const everything = !!role?.fullAccess;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-role`}>{t('role')}</Label>
        <select
          id={`${id}-role`}
          className={selectClass}
          value={value.roleId}
          aria-invalid={!!errors.roleId}
          onChange={(e) => {
            const next = roles.find((r) => r.id === e.target.value);
            set({ roleId: e.target.value, modules: next && !next.fullAccess ? givable(options, next.permissions) : value.modules });
          }}
        >
          {!role && <option value="">{t('chooseRole')}</option>}
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        {role?.description && <p className="text-sm text-muted-foreground">{role.description}</p>}
        <FieldError code={errors.roleId} />
      </div>

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold">{t('modules')}</legend>
        {everything ? (
          <p className="rounded-lg bg-info-bg px-3 py-2 text-sm text-info-fg">{t('fullAccessNote')}</p>
        ) : (
          <>
            <p className="mb-1 text-sm text-muted-foreground">{t('modulesHint')}</p>
            <div className="grid gap-x-4 sm:grid-cols-2">
              {options.modules.map((m) => {
                const on = value.modules.includes(m.key);
                return (
                  <div key={m.key} className="flex min-h-11 items-center gap-3">
                    <Checkbox id={`${id}-m-${m.key}`} checked={on} disabled={!m.canGive} onCheckedChange={(c) => set({ modules: toggle(value.modules, m.key, c === true) })} />
                    <Label htmlFor={`${id}-m-${m.key}`} className="flex-1 font-normal">
                      {t(`module.${m.key}`)}
                      {on && !roleModules.includes(m.key) && <span className="block text-xs text-warn-fg">{t('roleHasNothing')}</span>}
                    </Label>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-main`}>{t('mainBranch')}</Label>
          <select id={`${id}-main`} className={selectClass} value={value.mainBranchId ?? ''} onChange={(e) => set({ mainBranchId: e.target.value || null })}>
            <option value="">{t('none')}</option>
            {options.branches.filter((b) => b.canGive || b.id === value.mainBranchId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-dept`}>{t('department')}</Label>
          <select id={`${id}-dept`} className={selectClass} value={value.departmentId ?? ''} onChange={(e) => set({ departmentId: e.target.value || null })}>
            <option value="">{t('none')}</option>
            {options.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>

      {!everything && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-semibold">{t('branchAccess')}</legend>
          <div className="flex min-h-11 items-center gap-3">
            <Checkbox id={`${id}-all`} checked={value.allBranches} disabled={!options.canGiveAllBranches} onCheckedChange={(c) => set({ allBranches: c === true })} />
            <Label htmlFor={`${id}-all`} className="font-normal">{t('allBranches')}</Label>
          </div>
          {!value.allBranches && options.branches.filter((b) => b.id !== value.mainBranchId).map((b) => (
            <div key={b.id} className="flex min-h-11 items-center gap-3">
              <Checkbox id={`${id}-b-${b.id}`} checked={value.branchIds.includes(b.id)} disabled={!b.canGive} onCheckedChange={(c) => set({ branchIds: toggle(value.branchIds, b.id, c === true) })} />
              <Label htmlFor={`${id}-b-${b.id}`} className="font-normal">{b.name}</Label>
            </div>
          ))}
          {!value.allBranches && !value.mainBranchId && !value.branchIds.length && <p className="text-sm text-warn-fg">{t('chooseBranch')}</p>}
          {!value.allBranches && value.mainBranchId && <p className="text-sm text-muted-foreground">{t('mainIncluded')}</p>}
        </fieldset>
      )}
    </>
  );
}
