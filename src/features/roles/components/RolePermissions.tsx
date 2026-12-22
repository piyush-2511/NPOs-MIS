'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckField, FormError, SelectField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { saveRolePermissionsAction } from '../actions';
import type { PermissionGroup, RoleRow } from '../queries';

/** Choose a role, tick what it may do, save. */
export function RolePermissions({ role, roles, groups, canChange }: { role: RoleRow; roles: RoleRow[]; groups: PermissionGroup[]; canChange: boolean }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [ticked, setTicked] = useState(role.permissions);
  const { pending, error, save } = useSave();
  const all = groups.flatMap((g) => g.permissions.map((p) => p.key));
  const locked = role.fullAccess || !canChange;
  const has = (key: string) => role.fullAccess || ticked.includes(key);
  const set = (keys: string[], on: boolean) => setTicked((now) => (on ? [...new Set([...now, ...keys])] : now.filter((k) => !keys.includes(k))));
  const changed = ticked.length !== role.permissions.length || ticked.some((k) => !role.permissions.includes(k));

  return (
    <>
      <Card>
        <div className="max-w-xs">
          <SelectField name="role" label={t('roles.name')} value={role.id} options={roles.map((r) => ({ value: r.id, label: r.name }))} onChange={(e) => router.push(`/admin/roles/${e.target.value}`)} />
        </div>
      </Card>
      <Card className="flex flex-col gap-4">
        {role.fullAccess && <p className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t('roles.fullAccessNote')}</p>}
        {!role.fullAccess && !canChange && <p className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t('roles.readOnly')}</p>}
        <CheckField label={t('roles.selectAll')} checked={all.every(has)} disabled={locked} onCheckedChange={(c) => set(all, c === true)} />
        {groups.map((g) => {
          const keys = g.permissions.map((p) => p.key);
          return (
            <fieldset key={g.module} className="min-w-0">
              <legend className="mb-2 w-full rounded-md bg-secondary px-3 py-2.5 text-center font-semibold">
                {t(`staff.module.${g.module}`)} <span className="text-sm font-normal text-muted-foreground">{t('roles.count', { n: keys.filter(has).length, all: keys.length })}</span>
              </legend>
              <div className="grid gap-x-6 px-1 sm:grid-cols-2 xl:grid-cols-3">
                {g.permissions.map((p) => {
                  const text = `roles.perm.${p.key.replaceAll('.', '_')}`;
                  return <CheckField key={p.key} label={t.has(text) ? t(text) : p.name} checked={has(p.key)} disabled={locked} onCheckedChange={(c) => set([p.key], c === true)} />;
                })}
              </div>
            </fieldset>
          );
        })}
        <p className="text-sm text-muted-foreground">{t('roles.moduleNote')}</p>
        <FormError code={error} />
        {!locked && (
          <div className="flex justify-end gap-2">
            <Button variant="destructive" disabled={!changed || pending} onClick={() => setTicked(role.permissions)}>{t('roles.undo')}</Button>
            <Button disabled={!changed || pending} onClick={() => save(() => saveRolePermissionsAction({ id: role.id, permissions: ticked }), () => toast.success(t('saved', { name: role.name })))}>
              {pending ? t('saving') : t('submit')}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
