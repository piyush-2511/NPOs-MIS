'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { KeyRoundIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { saveRoleAction, setRoleStatusAction } from '../actions';
import type { RoleRow } from '../queries';

export function RolesList({ roles, canChange }: { roles: RoleRow[]; canChange: boolean }) {
  const t = useTranslations('admin');
  const router = useRouter();
  const [editing, setEditing] = useState<RoleRow | 'new' | null>(null);
  const { pending, error, fields, save, clear } = useSave();
  const quick = useQuickSave();
  const current = editing === 'new' ? null : editing;
  const badge = (r: RoleRow) => <Badge tone={r.active ? 'ok' : 'neutral'}>{r.active ? t('active') : t('inactive')}</Badge>;
  const close = () => {
    clear();
    setEditing(null);
  };
  const columns: Column<RoleRow>[] = [
    { key: 'name', label: t('roles.name'), cell: (r) => <span className="font-medium">{r.name}</span>, locked: true },
    { key: 'description', label: t('roles.description'), cell: (r) => r.description ?? '' },
    { key: 'people', label: t('roles.people'), cell: (r) => r.people },
    { key: 'permissions', label: t('roles.permissions'), cell: (r) => (r.fullAccess ? t('roles.everything') : r.permissions.length) },
    { key: 'status', label: t('status'), cell: badge, locked: true },
    {
      key: 'actions', label: t('actions'), cell: (r) => (
        <div className="flex flex-wrap gap-1">
          <Button asChild variant="ghost" size="sm"><Link href={`/admin/roles/${r.id}`} className="no-underline"><KeyRoundIcon aria-hidden /> {t('roles.permissions')}</Link></Button>
          {canChange && !r.fullAccess && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setEditing(r)} aria-label={t('editNamed', { name: r.name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
              <Button variant="ghost" size="sm" disabled={quick.pending} onClick={() => quick.run(() => setRoleStatusAction({ id: r.id, active: !r.active }), () => toast.success(t('saved', { name: r.name })))}>
                {r.active ? t('switchOff') : t('switchOn')}
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];
  return (
    <>
      <DataTable
        columns={columns} rows={roles} rowKey={(r) => r.id} total={roles.length} page={1} pageSize={Math.max(roles.length, 1)} paged={false}
        mobileTitle={(r) => <span className="flex items-center gap-2">{r.name} {badge(r)}</span>}
        toolbar={canChange && <Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('roles.add')}</Button>}
      />
      {editing && (
        <FormDialog
          title={current ? t('roles.edit') : t('roles.add')} intro={current ? undefined : t('roles.addIntro')} onClose={close} error={error} pending={pending} submitLabel={t('submit')}
          onSubmit={(v) =>
            save(() => saveRoleAction({ ...v, id: current?.id }), ({ id }) => {
              toast.success(t('saved', { name: String(v.name) }));
              close();
              if (!current) router.push(`/admin/roles/${id}`);
            })
          }
        >
          <TextField name="name" label={t('roles.name')} required maxLength={60} defaultValue={current?.name} error={fields.name} />
          <TextAreaField name="description" label={t('roles.description')} maxLength={300} defaultValue={current?.description ?? ''} error={fields.description} />
        </FormDialog>
      )}
    </>
  );
}
