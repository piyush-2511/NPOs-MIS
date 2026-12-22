'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { saveDepartmentAction, setDepartmentStatusAction } from '../actions';
import type { DepartmentRow } from '../queries';

type Props = { rows: DepartmentRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null };

export function DepartmentsList({ rows, total, page, pageSize, sort }: Props) {
  const t = useTranslations('admin');
  const [editing, setEditing] = useState<DepartmentRow | 'new' | null>(null);
  const { pending, error, fields, save, clear } = useSave();
  const quick = useQuickSave();
  const badge = (d: DepartmentRow) => <Badge tone={d.active ? 'ok' : 'neutral'}>{d.active ? t('active') : t('inactive')}</Badge>;
  const close = () => {
    clear();
    setEditing(null);
  };
  const columns: Column<DepartmentRow>[] = [
    { key: 'name', label: t('departments.name'), cell: (d) => <span className="font-medium">{d.name}</span>, sortable: true, locked: true },
    { key: 'status', label: t('status'), cell: badge, locked: true },
    {
      key: 'actions', label: t('actions'), cell: (d) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(d)} aria-label={t('editNamed', { name: d.name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
          <Button variant="ghost" size="sm" disabled={quick.pending} onClick={() => quick.run(() => setDepartmentStatusAction({ id: d.id, active: !d.active }), () => toast.success(t('saved', { name: d.name })))}>
            {d.active ? t('switchOff') : t('switchOn')}
          </Button>
        </div>
      ),
    },
  ];
  const current = editing === 'new' ? null : editing;
  return (
    <>
      <DataTable
        columns={columns} rows={rows} rowKey={(d) => d.id} total={total} page={page} pageSize={pageSize} sort={sort}
        mobileTitle={(d) => <span className="flex items-center gap-2">{d.name} {badge(d)}</span>}
        toolbar={<Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('departments.add')}</Button>}
      />
      {editing && (
        <FormDialog
          title={current ? t('departments.edit') : t('departments.add')} onClose={close} error={error} pending={pending} submitLabel={t('submit')}
          onSubmit={(v) => save(() => saveDepartmentAction({ ...v, id: current?.id }), () => { toast.success(t('saved', { name: String(v.name) })); close(); })}
        >
          <TextField name="name" label={t('departments.name')} required maxLength={80} defaultValue={current?.name} error={fields.name} />
        </FormDialog>
      )}
    </>
  );
}
